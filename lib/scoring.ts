/**
 * The Resilience Builder scoring engine.
 *
 * Everything in this file is a PURE function of its inputs — no React, no
 * localStorage, no network. It is imported by both the client UI and the
 * server API routes, and it is the deterministic half of the app: the AI
 * features never change any number produced here.
 */
import type {
  Bench,
  Choice,
  CurrentRun,
  MaturityState,
  Playbook,
  RiskTier,
  Scenario,
  ScenarioOption,
  Session,
  SubScores,
  SupplierProfile,
  Tier,
  WargamePosture,
  WargameResult,
  WargameRun,
} from "./types";

/* ------------------------------------------------------------- basic maths */

export const WEIGHTS = { cost: 0.3, service: 0.3, lead: 0.2, risk: 0.2 } as const;

/** Industry benchmark per built-in scenario id. AI scenarios fall back to 60. */
export const BENCH_AVG: Record<string, number> = {
  port: 61,
  insolvency: 58,
  tariff: 60,
  material: 57,
  surge: 62,
};

export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const round1 = (n: number) => Math.round(n);
export const signed = (n: number, suffix = "") => (n > 0 ? "+" : "") + n + suffix;

/** Weighted composite of one option's 0-100 sub-scores. */
export function roundComposite(sc: SubScores): number {
  return (
    sc.cost * WEIGHTS.cost +
    sc.service * WEIGHTS.service +
    sc.lead * WEIGHTS.lead +
    sc.risk * WEIGHTS.risk
  );
}

/** Each sub-score independently averaged across a run's choices, rounded. */
export function avgSubs(items: { scores: SubScores }[]): SubScores {
  const a = { cost: 0, service: 0, lead: 0, risk: 0 };
  items.forEach((c) => {
    a.cost += c.scores.cost;
    a.service += c.scores.service;
    a.lead += c.scores.lead;
    a.risk += c.scores.risk;
  });
  const n = items.length || 1;
  return {
    cost: round1(a.cost / n),
    service: round1(a.service / n),
    lead: round1(a.lead / n),
    risk: round1(a.risk / n),
  };
}

/** For each round, the option with the highest composite. */
export function optimalPath(scn: Scenario): { opt: ScenarioOption; comp: number }[] {
  return scn.rounds.map((r) => {
    let best = r.options[0];
    let bc = roundComposite(best.scores);
    r.options.forEach((o) => {
      const c = roundComposite(o.scores);
      if (c > bc) {
        bc = c;
        best = o;
      }
    });
    return { opt: best, comp: bc };
  });
}

/* ------------------------------------------------------------- scenario text */

/** Fills the {SUP} {COMP} {CITY} {GEO} {IND} {PO} {INV} {SKU} {WIN} {FINLO} {FINHI} tokens. */
export function interpolate(scn: Scenario, session: Session | null): string {
  const s = session ?? { industry: "your industry", geo: "your primary region" };
  const m = scn.metrics;
  return scn.narrative
    .replaceAll("{SUP}", scn.supplier)
    .replaceAll("{COMP}", scn.component)
    .replaceAll("{CITY}", scn.city)
    .replaceAll("{GEO}", s.geo)
    .replaceAll("{IND}", s.industry)
    .replaceAll("{PO}", m.po)
    .replaceAll("{INV}", String(m.invDays))
    .replaceAll("{SKU}", String(m.skus))
    .replaceAll("{WIN}", String(m.window))
    .replaceAll("{FINLO}", m.fin[0])
    .replaceAll("{FINHI}", m.fin[1]);
}

/** Progressive escalation: sort by difficulty, advance by completed-run count. */
export function scenariosByDifficulty(scenarios: Scenario[]): Scenario[] {
  return [...scenarios].sort((a, b) => a.difficulty - b.difficulty);
}

export function nextAutoScenario(scenarios: Scenario[], completedRuns: number): Scenario {
  const ordered = scenariosByDifficulty(scenarios);
  return ordered[completedRuns % ordered.length];
}

/* ------------------------------------------------------------- run scoring */

/** Heuristic scoring applied to a free-text "improvised" choice. */
export const CUSTOM_CHOICE = {
  scores: { cost: 60, service: 60, lead: 58, risk: 60 } as SubScores,
  cost: 8,
  lead: -2,
  service: 2,
  risk: "Neutral" as RiskTier,
  outcome:
    "Your improvised approach is scored heuristically in simulation mode: partial benefit, moderate cost, and residual risk. Map it to a structured option for a precise read.",
};

export function runScore(choices: Choice[]): number {
  return round1(choices.reduce((s, c) => s + c.composite, 0) / (choices.length || 1));
}

export function computeBench(
  scn: Scenario,
  previousScore: number | null,
): Bench {
  const opt = optimalPath(scn);
  const optScore = round1(opt.reduce((s, o) => s + o.comp, 0) / opt.length);
  return {
    optimal: optScore,
    industry: BENCH_AVG[scn.id] ?? 60,
    previous: previousScore,
  };
}

function weakReason(c: Choice): string {
  const dims: [string, number, string][] = [
    ["cost", c.scores.cost, "cost efficiency"],
    ["service", c.scores.service, "service level"],
    ["lead", c.scores.lead, "lead-time"],
    ["risk", c.scores.risk, "risk exposure"],
  ];
  dims.sort((a, b) => a[1] - b[1]);
  return `The biggest drag was ${dims[0][2]} (${dims[0][1]}/100); it left you exposed on that dimension.`;
}

function deriveLessons(subs: SubScores): string[] {
  const arr: [string, number][] = [
    ["Cost Efficiency", subs.cost],
    ["Service Level", subs.service],
    ["Lead-Time Management", subs.lead],
    ["Risk Reduction", subs.risk],
  ];
  arr.sort((a, b) => a[1] - b[1]);
  return [
    `Your weakest dimension was ${arr[0][0]} (${arr[0][1]}/100). Build a deliberate plan for it before the next disruption of this type.`,
    "Every option here carried a trade-off — the strongest runs spent on resilience (dual-sourcing, reserved capacity) rather than only reacting to the symptom.",
    "Address root causes (concentration, single-source dependency) over symptoms (one closed lane); structural fixes scored higher on risk and durability.",
  ];
}

export function genPlaybook(
  cur: CurrentRun,
  scn: Scenario,
  score: number,
  subs: SubScores,
  bench: Bench,
): Playbook {
  const positives: string[] = [];
  const mistakes: string[] = [];
  cur.choices.forEach((c, i) => {
    if (c.composite >= 70) {
      positives.push(
        `Round ${i + 1}: “${c.label}” — strong call (${round1(c.composite)}/100). ${c.outcome}`,
      );
    } else if (c.composite < 55) {
      mistakes.push(
        `Round ${i + 1}: “${c.label}” — underperformed (${round1(c.composite)}/100). ${weakReason(c)}`,
      );
    }
  });
  if (!positives.length) {
    positives.push(
      "You kept the simulation moving and avoided total inaction, but no single decision scored in the strong range.",
    );
  }
  if (!mistakes.length) {
    mistakes.push("No decision fell into the weak range — a disciplined, trade-off-aware run.");
  }
  const opt = optimalPath(scn);
  const recommended = opt.map((o, i) => `Round ${i + 1}: ${o.opt.label} (${round1(o.comp)}/100).`);
  return {
    type: cur.type,
    scenarioId: scn.id,
    date: Date.now(),
    score,
    subs,
    bench,
    decisions: cur.choices.map((c, i) => `Round ${i + 1}: ${c.label}`),
    positives,
    mistakes,
    recommended,
    bestPractices: scn.bestPractices,
    lessons: deriveLessons(subs),
  };
}

export function scoreStatus(s: number): string {
  return s >= 85
    ? "Elite — well above benchmark"
    : s >= 70
      ? "Strong — above industry average"
      : s >= 55
        ? "Adequate — room to improve"
        : "Fragile — high exposure";
}

export function gaugeColor(score: number): string {
  return score >= 80 ? "#1f9d6b" : score >= 65 ? "#2e6fb0" : score >= 50 ? "#c6851b" : "#c0392b";
}

/* ------------------------------------------------------- supplier profiler */

export const PROFILER_DIMS = [
  { key: "geo", label: "Geographic concentration", hint: "Single-region or single-country sourcing exposure" },
  { key: "single", label: "Single-source dependency", hint: "Share of category spend concentrated with this supplier" },
  { key: "fin", label: "Financial stability", hint: "Solvency, credit rating, and payment behavior" },
  { key: "perf", label: "Historical performance", hint: "On-time delivery, quality defects, prior disruptions" },
  { key: "esg", label: "ESG & compliance risk", hint: "Labor, environmental, and regulatory exposure" },
] as const;

export function profilerTier(c: number): Tier {
  if (c <= 8) return { t: "Low Risk", cls: "Reduced", color: "#1f9d6b" };
  if (c <= 15) return { t: "Moderate Risk", cls: "Neutral", color: "#c6851b" };
  if (c <= 20) return { t: "High Risk", cls: "Elevated", color: "#c0392b" };
  return { t: "Critical Risk", cls: "Critical", color: "#8e1f15" };
}

export function computeProfile(name: string, vals: Record<string, number>): SupplierProfile {
  const composite = PROFILER_DIMS.reduce((s, d) => s + (vals[d.key] || 1), 0);
  return { name, vals, composite, tier: profilerTier(composite), date: Date.now(), ai: null };
}

/* ------------------------------------------------------------ maturity model */

export const MATURITY_DIMS = [
  {
    key: "visibility",
    label: "Supply Chain Visibility",
    levels: [
      "No visibility beyond Tier-1 POs",
      "Tier-1 visibility, manual and lagging",
      "Tier-1 dashboards with some lead-time data",
      "Tier-2 visibility with risk alerting",
      "Real-time multi-tier visibility with risk signals",
    ],
    actions: [
      "Build a Tier-1 supplier and PO register.",
      "Stand up a lead-time and on-time-delivery dashboard.",
      "Begin mapping Tier-2 dependencies for critical categories.",
      "Add automated risk alerting (financial, geographic, weather).",
    ],
  },
  {
    key: "diversification",
    label: "Supplier Diversification",
    levels: [
      "Mostly sole-sourced critical items",
      "A few backups, none qualified",
      "Qualified secondary on key categories",
      "Dual-source with reserved capacity",
      "Multi-region, flex-capacity network",
    ],
    actions: [
      "Inventory all sole-sourced critical items.",
      "Qualify a secondary supplier on top-spend categories.",
      "Negotiate reserved capacity with secondaries.",
      "Add out-of-region options to remove geographic concentration.",
    ],
  },
  {
    key: "buffer",
    label: "Inventory & Buffer Strategy",
    levels: [
      "Minimal buffer, cost-only logic",
      "Flat safety stock, not risk-based",
      "Some risk-based buffers on key items",
      "Segmented buffers by criticality",
      "Dynamic buffers tied to risk signals",
    ],
    actions: [
      "Define safety-stock targets for critical SKUs.",
      "Segment inventory policy by criticality and margin.",
      "Tie buffer sizing to supplier lead-time variability.",
      "Automate buffer adjustment from risk signals.",
    ],
  },
  {
    key: "governance",
    label: "Risk Governance & Monitoring",
    levels: [
      "No formal risk ownership",
      "Ad-hoc, reactive reviews",
      "Periodic supplier risk reviews",
      "Scored risk register with owners",
      "Continuous monitoring with board reporting",
    ],
    actions: [
      "Assign clear risk ownership for critical categories.",
      "Establish a quarterly supplier risk review.",
      "Maintain a scored, owned risk register.",
      "Add continuous monitoring and escalation thresholds.",
    ],
  },
  {
    key: "agility",
    label: "Response Agility & Playbooks",
    levels: [
      "No playbooks; improvised response",
      "Tribal knowledge only",
      "Some documented playbooks",
      "Playbooks rehearsed occasionally",
      "Regularly war-gamed and rehearsed",
    ],
    actions: [
      "Document response playbooks for top disruption types.",
      "Define decision rights and escalation paths.",
      "Run a tabletop exercise on your top risk.",
      "Schedule recurring war-gaming and after-action reviews.",
    ],
  },
] as const;

export function maturityTier(score: number): Tier {
  if (score < 40) return { t: "Reactive", color: "#c0392b" };
  if (score < 60) return { t: "Developing", color: "#c6851b" };
  if (score < 75) return { t: "Established", color: "#2e6fb0" };
  if (score < 90) return { t: "Proactive", color: "#1f9d6b" };
  return { t: "Resilient", color: "#127a4f" };
}

export function computeMaturity(vals: Record<string, number>): MaturityState {
  const lv = MATURITY_DIMS.map((d) => vals[d.key] || 1);
  const avg = lv.reduce((a, b) => a + b, 0) / lv.length;
  const score = round1(avg * 20);
  const roadmap = MATURITY_DIMS.filter((d) => (vals[d.key] || 1) <= 3).map((d) => {
    const v = vals[d.key] || 1;
    return { dim: d.label, level: v, action: d.actions[clamp(v - 1, 0, d.actions.length - 1)] };
  });
  return { vals, score, avg: Math.round(avg * 10) / 10, tier: maturityTier(score), roadmap };
}

/* --------------------------------------------------------------- war-game */

/**
 * War-game postures. These weights are used ONLY to pick which option a
 * posture would choose each round. The displayed resilience score always uses
 * the standard WEIGHTS on the picked options' sub-scores.
 */
export const POSTURES_WG: WargamePosture[] = [
  {
    key: "lean",
    name: "Single-Source Lean",
    desc: "Minimize cost and inventory; tolerate concentration risk.",
    w: { cost: 0.6, service: 0.2, lead: 0.1, risk: 0.1 },
    color: "#c6851b",
  },
  {
    key: "buffered",
    name: "Dual-Source Buffered",
    desc: "Diversify supply and hold buffer; pay for resilience.",
    w: { cost: 0.1, service: 0.3, lead: 0.15, risk: 0.45 },
    color: "#1f9d6b",
  },
  {
    key: "agile",
    name: "Agile Diversified",
    desc: "Flexible multi-region sourcing tuned to recover fast.",
    w: { cost: 0.2, service: 0.3, lead: 0.3, risk: 0.2 },
    color: "#2e6fb0",
  },
];

export function postureSelect(scn: Scenario, posture: WargamePosture): WargameResult {
  const picks = scn.rounds.map((r) => {
    let best = r.options[0];
    let bs = -1;
    r.options.forEach((o) => {
      const sc = o.scores;
      const v =
        sc.cost * posture.w.cost +
        sc.service * posture.w.service +
        sc.lead * posture.w.lead +
        sc.risk * posture.w.risk;
      if (v > bs) {
        bs = v;
        best = o;
      }
    });
    return best;
  });
  const subs = avgSubs(picks.map((o) => ({ scores: o.scores })));
  const composite = round1(
    subs.cost * WEIGHTS.cost +
      subs.service * WEIGHTS.service +
      subs.lead * WEIGHTS.lead +
      subs.risk * WEIGHTS.risk,
  );
  const cost = picks.reduce((s, o) => s + o.cost, 0) / picks.length;
  const lead = picks.reduce((s, o) => s + o.lead, 0);
  const service = picks.reduce((s, o) => s + o.service, 0) / picks.length;
  const order: RiskTier[] = ["Reduced", "Neutral", "Elevated", "Critical"];
  const worst = picks.reduce<RiskTier>(
    (w, o) => (order.indexOf(o.risk) > order.indexOf(w) ? o.risk : w),
    "Reduced",
  );
  return {
    posture,
    picks,
    subs,
    composite,
    agg: { cost: Math.round(cost), lead, service: Math.round(service), risk: worst },
  };
}

export function runWargame(scn: Scenario): WargameRun {
  const results = POSTURES_WG.map((p) => postureSelect(scn, p));
  let win = results[0];
  results.forEach((r) => {
    if (r.composite > win.composite) win = r;
  });
  return { scn, results, winner: win.posture.key };
}
