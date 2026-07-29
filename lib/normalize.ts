/**
 * Defensive validator / sanitizer for AI-returned content.
 *
 * Model output is NEVER trusted. Every scenario Claude produces is run through
 * `normalizeScenario()` on the server before it is sent to the browser:
 * malformed entries are dropped, out-of-range numbers are clamped, missing
 * fields get sane defaults. A bad model response can therefore degrade the
 * result but can never crash a route or the UI.
 *
 * The rules implemented here are the ones documented in
 * `docs/SCENARIO-SCHEMA.md` (which remains the canonical scenario spec).
 */
import { RISK_TIERS } from "./types";
import type {
  CoachingNote,
  Citation,
  MaturityRoadmapAnalysis,
  RiskTier,
  Scenario,
  ScenarioOption,
  ScenarioRound,
  SupplierRiskAnalysis,
  WargameInsight,
} from "./types";

type Unknown = Record<string, unknown>;

function asObject(v: unknown): Unknown | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Unknown) : null;
}

function num(v: unknown, def: number, lo?: number, hi?: number): number {
  let n = Number(v);
  if (!isFinite(n)) n = def;
  if (lo != null) n = Math.max(lo, n);
  if (hi != null) n = Math.min(hi, n);
  return n;
}

function str(v: unknown, def: string): string;
function str(v: unknown, def: null): string | null;
function str(v: unknown, def: string | null): string | null {
  return typeof v === "string" && v.trim() ? v : def;
}

function strArray(v: unknown, max = 12): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .map((x) => x.trim())
    .slice(0, max);
}

/* ----------------------------------------------------------------- scenario */

function normalizeOption(raw: unknown, index: number): ScenarioOption | null {
  const o = asObject(raw);
  if (!o) return null;
  const label = str(o.label, null);
  // An option without a label is unusable — drop it.
  if (!label) return null;
  const sc = asObject(o.scores) ?? {};
  const risk = typeof o.risk === "string" && (RISK_TIERS as readonly string[]).includes(o.risk)
    ? (o.risk as RiskTier)
    : "Neutral";
  return {
    key: str(o.key, `opt${index}`),
    label,
    cost: num(o.cost, 0, -50, 60),
    lead: Math.round(num(o.lead, 0, -60, 60)),
    service: num(o.service, 0, -40, 40),
    risk,
    note: str(o.note, ""),
    outcome: str(o.outcome, "Outcome simulated for this choice."),
    insight: str(o.insight, null),
    scores: {
      cost: num(sc.cost, 55, 0, 100),
      service: num(sc.service, 55, 0, 100),
      lead: num(sc.lead, 55, 0, 100),
      risk: num(sc.risk, 55, 0, 100),
    },
  };
}

function normalizeRound(raw: unknown, index: number): ScenarioRound | null {
  const r = asObject(raw);
  if (!r) return null;
  const optionsRaw = Array.isArray(r.options) ? r.options : [];
  const options = optionsRaw
    .map((o, i) => normalizeOption(o, i))
    .filter((o): o is ScenarioOption => o !== null);
  // A round needs at least two real choices to be a decision at all.
  if (options.length < 2) return null;
  // Keys must be unique within a round (the UI selects options by key).
  const seen = new Set<string>();
  options.forEach((o, i) => {
    let k = o.key;
    while (seen.has(k)) k = `${o.key}-${i}`;
    o.key = k;
    seen.add(k);
  });
  return {
    id: str(r.id, `r${index + 1}`),
    prompt: str(r.prompt, "What is your move?"),
    options,
  };
}

/**
 * Turn one raw object from Claude into a Scenario, or return null if it is
 * beyond repair (no `type`, or no round with >= 2 valid options).
 */
export function normalizeScenario(raw: unknown, index = 0): Scenario | null {
  try {
    const s = asObject(raw);
    if (!s) return null;
    const type = str(s.type, null);
    if (!type) return null;

    const slug =
      (str(s.id, "") || type)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `ai-${index}`;

    const m = asObject(s.metrics) ?? {};
    const finRaw = m.fin;
    const fin: [string, string] =
      Array.isArray(finRaw) && finRaw.length >= 2
        ? [String(finRaw[0]), String(finRaw[1])]
        : ["$1.0M", "$5.0M"];

    const rounds = (Array.isArray(s.rounds) ? s.rounds : [])
      .map((r, i) => normalizeRound(r, i))
      .filter((r): r is ScenarioRound => r !== null)
      .slice(0, 3);
    if (!rounds.length) return null;

    return {
      id: slug,
      type,
      focus: str(s.focus, "general"),
      difficulty: Math.round(num(s.difficulty, 2, 1, 3)),
      supplier: str(s.supplier, "a key supplier"),
      component: str(s.component, "critical inputs"),
      city: str(s.city, "—"),
      metrics: {
        invDays: Math.round(num(m.invDays, 14, 0, 365)),
        po: str(m.po, "$2.0M"),
        skus: Math.round(num(m.skus, 40, 1, 99999)),
        window: Math.round(num(m.window, 21, 1, 365)),
        fin,
      },
      narrative: str(s.narrative, `${type} affecting {SUP} for {COMP} in {GEO}.`),
      rounds,
      bestPractices: strArray(s.bestPractices, 6),
      source: "ai",
    };
  } catch {
    return null;
  }
}

/**
 * Normalize a whole batch and guarantee id uniqueness against ids that already
 * exist in the app (built-ins plus previously generated scenarios).
 */
export function normalizeScenarioBatch(raw: unknown, existingIds: string[] = []): Scenario[] {
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set(existingIds);
  const out: Scenario[] = [];
  list.forEach((item, i) => {
    const s = normalizeScenario(item, i);
    if (!s) return;
    let id = s.id;
    let n = 1;
    while (seen.has(id)) id = `${s.id}-${++n}`;
    s.id = id;
    seen.add(id);
    out.push(s);
  });
  return out;
}

/* -------------------------------------------------------------- AI payloads */

export function normalizeCitations(raw: unknown, max = 6): Citation[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c) => {
      const o = asObject(c);
      if (!o) return null;
      const url = str(o.url, null);
      if (!url) return null;
      return { title: str(o.title, url), url };
    })
    .filter((c): c is Citation => c !== null)
    .slice(0, max);
}

export function normalizeCoaching(raw: unknown): CoachingNote | null {
  const o = asObject(raw);
  if (!o) return null;
  const title = str(o.title, null);
  const body = str(o.body, null);
  if (!title && !body) return null;
  return { title: title ?? "Coaching note", body: body ?? "" };
}

export function normalizeSupplierAnalysis(raw: unknown): SupplierRiskAnalysis | null {
  const o = asObject(raw);
  if (!o) return null;
  const narrative = str(o.narrative, null);
  const recommendations = strArray(o.recommendations, 6);
  if (!narrative && !recommendations.length) return null;
  return {
    narrative: narrative ?? "",
    recommendations,
    citations: normalizeCitations(o.citations),
  };
}

export function normalizeMaturityAnalysis(raw: unknown): MaturityRoadmapAnalysis | null {
  const o = asObject(raw);
  if (!o) return null;
  const summary = str(o.summary, null);
  const prioritiesRaw = Array.isArray(o.priorities) ? o.priorities : [];
  const priorities = prioritiesRaw
    .map((p) => {
      const po = asObject(p);
      if (!po) return null;
      const title = str(po.title, null);
      const detail = str(po.detail, null);
      if (!title && !detail) return null;
      return { title: title ?? "Priority", detail: detail ?? "" };
    })
    .filter((p): p is { title: string; detail: string } => p !== null)
    .slice(0, 8);
  if (!summary && !priorities.length) return null;
  return { summary: summary ?? "", priorities, citations: normalizeCitations(o.citations) };
}

export function normalizeWargameInsight(raw: unknown): WargameInsight | null {
  const o = asObject(raw);
  if (!o) return null;
  const verdict = str(o.verdict, null);
  if (!verdict) return null;
  return { verdict, citations: normalizeCitations(o.citations) };
}
