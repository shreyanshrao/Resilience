"use client";
/**
 * Run Simulation — launcher, active round, outcome and debrief.
 *
 * All scoring here is deterministic (lib/scoring.ts). The only AI touchpoint
 * is the "✦ Analyze Run" button on the debrief, which calls /api/coach and
 * renders the coaching note inline.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useOnboarding } from "@/components/AppShell";
import { AiActionButton, AiError, AiWorkingNote } from "@/components/AiAction";
import PlaybookCard from "@/components/PlaybookCard";
import { Gauge, OptionCard, RiskPill, ScoreBars } from "@/components/Visuals";
import { useToast } from "@/components/Toast";
import { postJson } from "@/lib/ai-client";
import { useStore } from "@/lib/store";
import {
  CUSTOM_CHOICE,
  clamp,
  computeBench,
  avgSubs,
  genPlaybook,
  interpolate,
  nextAutoScenario,
  round1,
  roundComposite,
  runScore,
  scoreStatus,
  signed,
} from "@/lib/scoring";
import type { AppState, Choice, CoachingNote, CurrentRun, LiveMetrics, Scenario } from "@/lib/types";

/* ------------------------------------------------------------- metric block */

function MetricBlock({
  scn,
  live,
  showLive,
}: {
  scn: Scenario;
  live: LiveMetrics;
  showLive: boolean;
}) {
  const m = scn.metrics;
  return (
    <>
      <div className="metrics">
        <div className={`metric ${m.invDays <= 12 ? "alert" : m.invDays <= 20 ? "warn" : ""}`}>
          <div className="k">Inventory on hand</div>
          <div className="v">{m.invDays} d</div>
          <div className="s">days of safety stock</div>
        </div>
        <div className="metric">
          <div className="k">Outstanding POs</div>
          <div className="v">{m.po}</div>
          <div className="s">at-risk commitments</div>
        </div>
        <div className="metric">
          <div className="k">Affected SKUs</div>
          <div className="v">{m.skus}</div>
          <div className="s">in disruption scope</div>
        </div>
        <div className="metric">
          <div className="k">Est. financial impact</div>
          <div className="v" style={{ fontSize: 18 }}>
            {m.fin[0]}–{m.fin[1]}
          </div>
          <div className="s">simulation estimate</div>
        </div>
      </div>
      {showLive && (
        <div className="metrics" style={{ marginTop: 12 }}>
          <div className="metric">
            <div className="k">Cost index</div>
            <div className="v" style={{ color: live.cost > 100 ? "var(--bad)" : "var(--good)" }}>
              {live.cost}
            </div>
            <div className="s">base 100</div>
          </div>
          <div className="metric">
            <div className="k">Service level</div>
            <div className="v">{live.service}%</div>
            <div className="s">fulfillment</div>
          </div>
          <div className="metric">
            <div className="k">Lead-time delta</div>
            <div className="v">{signed(live.lead, " d")}</div>
            <div className="s">vs baseline</div>
          </div>
          <div className="metric">
            <div className="k">Risk exposure</div>
            <div className="v" style={{ fontSize: 18 }}>
              <RiskPill risk={live.risk} />
            </div>
            <div className="s">current</div>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------- page */

export default function SimPage() {
  const { state, ready, setState, scenarios } = useStore();
  const onboarding = useOnboarding();
  const toast = useToast();

  const [showOutcome, setShowOutcome] = useState(false);
  const [customText, setCustomText] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  const cur = state.current;
  const scn = useMemo(
    () => (cur ? scenarios.find((s) => s.id === cur.scenarioId) ?? null : null),
    [cur, scenarios],
  );

  // Session gate — same behaviour as the original NAV_NEEDS_SESSION map.
  useEffect(() => {
    if (ready && !state.session) onboarding.open("/sim");
  }, [ready, state.session, onboarding]);

  if (!ready) {
    return (
      <div className="card">
        <p className="lead">Loading…</p>
      </div>
    );
  }
  if (!state.session) {
    return (
      <div className="card">
        <p className="lead">Configure a session to tailor scenarios to your context.</p>
        <button className="btn primary" onClick={() => onboarding.open("/sim")}>
          Initialize session →
        </button>
      </div>
    );
  }

  /* ------------------------------------------------------------ mutations */

  const beginScenario = (id: string) => {
    const target = scenarios.find((s) => s.id === id);
    if (!target) return;
    setShowOutcome(false);
    setState((prev) => ({
      ...prev,
      current: {
        scenarioId: id,
        type: target.type,
        title: target.type,
        roundIdx: 0,
        choices: [],
        finished: false,
        live: { cost: 100, service: 95, lead: 0, risk: "Neutral" },
        startedAt: Date.now(),
      },
    }));
  };

  /** Shared commit path for both structured and improvised choices. */
  const commitChoice = (prev: AppState, scenario: Scenario, choice: Choice): AppState => {
    const run = prev.current;
    if (!run) return prev;
    const choices = [...run.choices, choice];
    const live: LiveMetrics = {
      cost: round1(run.live.cost + choice.cost),
      service: clamp(round1(run.live.service + choice.service), 30, 100),
      lead: run.live.lead + choice.lead,
      risk: choice.risk,
    };
    const isLast = choice.round >= scenario.rounds.length - 1;

    if (!isLast) {
      return { ...prev, current: { ...run, choices, live, roundIdx: choice.round + 1 } };
    }

    // Finalize: score, benchmark, playbook, history.
    const subs = avgSubs(choices);
    const score = runScore(choices);
    const previous = [...prev.history].reverse().find((h) => h.type === run.type)?.score ?? null;
    const bench = computeBench(scenario, previous);
    const finished: CurrentRun = { ...run, choices, live, finished: true, score, subs, bench };
    const playbook = genPlaybook(finished, scenario, score, subs, bench);
    finished.playbook = playbook;

    const playbooks = [playbook, ...prev.playbooks].slice(0, 30);
    return {
      ...prev,
      current: finished,
      history: [
        ...prev.history,
        { type: run.type, scenarioId: scenario.id, score, subs, date: Date.now() },
      ],
      playbooks,
    };
  };

  const onChoose = (roundIdx: number, key: string) => {
    if (!scn) return;
    const opt = scn.rounds[roundIdx].options.find((o) => o.key === key);
    if (!opt) return;
    const choice: Choice = {
      round: roundIdx,
      key,
      label: opt.label,
      cost: opt.cost,
      lead: opt.lead,
      service: opt.service,
      risk: opt.risk,
      scores: opt.scores,
      composite: roundComposite(opt.scores),
      outcome: opt.outcome,
      insight: opt.insight ?? null,
    };
    setState((prev) => commitChoice(prev, scn, choice));
    setShowOutcome(true);
  };

  const onChooseCustom = (roundIdx: number) => {
    if (!scn) return;
    const text = customText.trim();
    const choice: Choice = {
      round: roundIdx,
      key: "custom",
      label: `Improvised approach${text ? `: ${text.slice(0, 80)}` : ""}`,
      cost: CUSTOM_CHOICE.cost,
      lead: CUSTOM_CHOICE.lead,
      service: CUSTOM_CHOICE.service,
      risk: CUSTOM_CHOICE.risk,
      scores: CUSTOM_CHOICE.scores,
      composite: roundComposite(CUSTOM_CHOICE.scores),
      outcome: CUSTOM_CHOICE.outcome,
      insight: null,
    };
    setCustomText("");
    setState((prev) => commitChoice(prev, scn, choice));
    setShowOutcome(true);
  };

  /* --------------------------------------------------------- AI: coaching */

  const analyzeRun = async () => {
    const pb = state.playbooks[0];
    if (!pb) return;
    setCoachLoading(true);
    setCoachError(null);
    try {
      const res = await postJson<{ coaching: CoachingNote }>("/api/coach", {
        session: state.session,
        scenarioType: pb.type,
        score: pb.score,
        bench: pb.bench,
        subs: pb.subs,
        decisions: pb.decisions,
      });
      setState((prev) => ({ ...prev, coaching: res.coaching }));
      toast("Analysis complete");
    } catch (e) {
      setCoachError(e instanceof Error ? e.message : "Unknown error.");
    } finally {
      setCoachLoading(false);
    }
  };

  /* ------------------------------------------------------------- rendering */

  // 1) Outcome screen, shown immediately after a choice.
  if (cur && scn && showOutcome && cur.choices.length) {
    const c = cur.choices[cur.choices.length - 1];
    return (
      <>
        <div className="h-row">
          <div>
            <div className="eyebrow">
              {scn.type} · Round {c.round + 1} of {scn.rounds.length}
            </div>
            <h1>Decision logged</h1>
          </div>
          <span className="chip">
            Round score: <b>{round1(c.composite)}/100</b>
          </span>
        </div>
        <div className="card">
          <div className="flex" style={{ gap: 8 }}>
            <span className="badge">Your choice</span>
            <b>{c.label}</b>
          </div>
          <div className="outcome">
            <b>Simulated outcome.</b> {c.outcome}
          </div>
          {c.insight && (
            <div className="insight">
              <b>Insight.</b> {c.insight}
            </div>
          )}
          <div className="divider" />
          <MetricBlock scn={scn} live={cur.live} showLive />
          <div className="flex" style={{ justifyContent: "flex-end", marginTop: 18 }}>
            <button className="btn primary" onClick={() => setShowOutcome(false)}>
              {cur.finished ? "View debrief & resilience score →" : "Continue to next decision →"}
            </button>
          </div>
        </div>
      </>
    );
  }

  // 2) Debrief.
  if (cur && scn && cur.finished && cur.playbook && cur.bench && cur.subs && cur.score != null) {
    const b = cur.bench;
    const delta = b.previous != null ? cur.score - b.previous : null;
    return (
      <>
        <div className="h-row">
          <div>
            <div className="eyebrow">{scn.type} · Debrief</div>
            <h1>Resilience Score</h1>
          </div>
          <button
            className="btn ghost"
            onClick={() => setState((prev) => ({ ...prev, current: null }))}
          >
            Run another →
          </button>
        </div>

        <div className="card">
          <div className="scorewrap">
            <div>
              <Gauge score={cur.score} />
              <div style={{ textAlign: "center", marginTop: 8 }}>
                <span className="chip">{scoreStatus(cur.score)}</span>
              </div>
            </div>
            <div>
              <ScoreBars subs={cur.subs} />
              <div className="divider" />
              <div className="bench">
                <span>
                  Optimal path: <b>{b.optimal}</b>
                </span>
                <span>
                  Industry avg: <b>{b.industry}</b>
                </span>
                <span>
                  Previous run: <b>{b.previous != null ? b.previous : "—"}</b>
                  {delta != null && (
                    <span className={delta >= 0 ? "pos" : "neg"}> ({signed(delta)})</span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        <PlaybookCard pb={cur.playbook} />

        {/* AI coaching — direct API call, result rendered right here. */}
        <div className="card">
          <div className="h-row">
            <div>
              <div className="eyebrow">✦ AI Coach</div>
              <h3 style={{ margin: 0 }}>Get a sharper playbook</h3>
            </div>
            <span className="badge ai">Grounded in live sources</span>
          </div>
          <p className="lead">
            Claude reviews your decisions against current market conditions and names the single
            highest-leverage change.
          </p>
          <div className="rb-actions">
            <AiActionButton
              label="✦ Analyze Run"
              loadingLabel="Analyzing…"
              loading={coachLoading}
              onClick={analyzeRun}
            />
          </div>
          <AiWorkingNote loading={coachLoading} />
          <AiError message={coachError} />
          {state.coaching && !coachLoading && (
            <div className="rb-ai">
              <h4>{state.coaching.title}</h4>
              <p>{state.coaching.body}</p>
            </div>
          )}
        </div>

        <div
          className="flex"
          style={{ justifyContent: "center", gap: 10, margin: "6px 0 20px", flexWrap: "wrap" }}
        >
          <Link className="btn" href="/playbooks">
            ▤ View playbooks & history
          </Link>
          <button
            className="btn primary"
            onClick={() => setState((prev) => ({ ...prev, current: null }))}
          >
            ◈ Next scenario →
          </button>
        </div>
      </>
    );
  }

  // 3) Active round.
  if (cur && scn && !cur.finished) {
    const ri = cur.roundIdx;
    const rnd = scn.rounds[ri];
    return (
      <>
        <div className="disrupt">
          <span className="tag">
            <span className="pulse" /> Disruption Alert · {scn.type}
          </span>
          <h2>
            {scn.type} — {scn.supplier}
          </h2>
          <p>{interpolate(scn, state.session)}</p>
        </div>
        <div className="card" style={{ marginTop: 18 }}>
          <MetricBlock scn={scn} live={cur.live} showLive={cur.choices.length > 0} />
        </div>
        <div className="card">
          <div className="h-row">
            <div>
              <div className="eyebrow">
                Round {ri + 1} of {scn.rounds.length}
              </div>
              <h3 style={{ margin: 0 }}>{rnd.prompt}</h3>
            </div>
            <span className="chip">Pick one — every option costs something</span>
          </div>
          <p className="lead">
            Projected impact is shown <b>before</b> you commit. Cost ↑ and lead-time ↑ are adverse;
            service ↑ is favorable.
          </p>
          <div className="grid g2" style={{ marginTop: 6 }}>
            {rnd.options.map((o, i) => (
              <OptionCard key={o.key} option={o} index={i} onChoose={() => onChoose(ri, o.key)} />
            ))}
          </div>
          <details style={{ marginTop: 14 }}>
            <summary style={{ cursor: "pointer", color: "var(--accent)", fontWeight: 600 }}>
              Propose your own approach
            </summary>
            <div style={{ marginTop: 10 }}>
              <textarea
                rows={2}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Describe your strategy. It will be scored heuristically in simulation mode."
              />
              <button
                className="btn ghost sm"
                style={{ marginTop: 8 }}
                onClick={() => onChooseCustom(ri)}
              >
                Submit improvised approach
              </button>
            </div>
          </details>
        </div>
      </>
    );
  }

  // 4) Launcher.
  const auto = nextAutoScenario(scenarios, state.history.length);
  const done = state.history.length;
  return (
    <>
      <div className="h-row">
        <div>
          <div className="eyebrow">Run Simulation</div>
          <h1>Launch a disruption scenario</h1>
        </div>
      </div>

      <div className="card" style={{ border: "1.5px solid var(--accent)" }}>
        <div className="flex" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
          <div>
            <div className="eyebrow">Recommended next · escalation level {auto.difficulty}</div>
            <h3 style={{ margin: ".2em 0" }}>{auto.type}</h3>
            <p className="lead" style={{ maxWidth: 560 }}>
              {interpolate(auto, state.session)}
            </p>
          </div>
          <button className="btn primary" onClick={() => beginScenario(auto.id)}>
            Launch scenario →
          </button>
        </div>
      </div>

      <div className="h-row">
        <h3 style={{ margin: 0 }}>Or choose a scenario type</h3>
        <Link className="btn ghost sm" href="/studio">
          ✦ Generate fresh scenarios with Claude →
        </Link>
      </div>

      <div className="grid g3">
        {scenarios.map((s) => (
          <div
            key={s.id}
            className="card"
            style={{ cursor: "pointer" }}
            onClick={() => beginScenario(s.id)}
          >
            <div className="flex" style={{ justifyContent: "space-between" }}>
              <span className={`badge${s.source === "ai" ? " ai" : ""}`}>
                Level {s.difficulty}
                {s.source === "ai" ? " · ✦ AI-Generated" : ""}
              </span>
              <span className="muted" style={{ fontSize: 12 }}>
                {s.rounds.length} rounds
              </span>
            </div>
            <h3 style={{ margin: ".4em 0 .2em" }}>{s.type}</h3>
            <p className="lead" style={{ fontSize: 13 }}>
              {s.supplier} · {s.component}
            </p>
            <div style={{ color: "var(--accent)", fontWeight: 600, fontSize: 13 }}>Launch →</div>
          </div>
        ))}
      </div>

      <p className="disabled-note">
        {done
          ? `You have completed ${done} run${done === 1 ? "" : "s"}. Scenarios escalate as you progress.`
          : "Scenarios escalate in complexity as you complete runs."}
      </p>
    </>
  );
}
