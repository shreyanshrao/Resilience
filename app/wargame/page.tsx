"use client";
/**
 * War-Game Lab — one disruption run under three sourcing postures.
 *
 * The three composite scores are deterministic (lib/scoring.ts). The verdict
 * panel used to be a hard-coded sentence; it is now produced live by Claude
 * via /api/wargame/insight, grounded in current market conditions.
 */
import { useEffect, useMemo, useState } from "react";
import { useOnboarding } from "@/components/AppShell";
import { AiActionButton, AiError, AiWorkingNote, SourceList } from "@/components/AiAction";
import { RiskPill, ScoreBars } from "@/components/Visuals";
import { useToast } from "@/components/Toast";
import { postJson } from "@/lib/ai-client";
import { useStore } from "@/lib/store";
import { interpolate, runWargame, signed } from "@/lib/scoring";
import type { WargameInsight, WargameResult } from "@/lib/types";

function PostureCard({ r, winner }: { r: WargameResult; winner: string }) {
  const win = r.posture.key === winner;
  return (
    <div className="card" style={win ? { border: `2px solid ${r.posture.color}` } : undefined}>
      <div className="flex" style={{ justifyContent: "space-between" }}>
        <span className="tier" style={{ background: `${r.posture.color}1a`, color: r.posture.color }}>
          {r.posture.name}
        </span>
        {win && (
          <span className="badge" style={{ background: `${r.posture.color}1a`, color: r.posture.color }}>
            Best
          </span>
        )}
      </div>
      <p className="lead" style={{ fontSize: 13, margin: "10px 0" }}>
        {r.posture.desc}
      </p>
      <div style={{ fontSize: 34, fontWeight: 800, color: r.posture.color }}>
        {r.composite}
        <span style={{ fontSize: 14, color: "var(--muted)" }}> /100</span>
      </div>
      <div className="divider" />
      <ScoreBars subs={r.subs} />
    </div>
  );
}

export default function WargamePage() {
  const { state, ready, scenarios } = useStore();
  const onboarding = useOnboarding();
  const toast = useToast();

  const [scnId, setScnId] = useState<string | null>(null);
  const [insight, setInsight] = useState<WargameInsight | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !state.session) onboarding.open("/wargame");
  }, [ready, state.session, onboarding]);

  const activeId = scnId ?? scenarios[0]?.id ?? null;
  const scn = useMemo(() => scenarios.find((s) => s.id === activeId) ?? null, [scenarios, activeId]);
  const res = useMemo(() => (scn ? runWargame(scn) : null), [scn]);

  // A new scenario means the previous verdict no longer applies.
  useEffect(() => {
    setInsight(null);
    setError(null);
  }, [activeId]);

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
        <p className="lead">Configure a session to run the war-game lab.</p>
        <button className="btn primary" onClick={() => onboarding.open("/wargame")}>
          Initialize session →
        </button>
      </div>
    );
  }
  if (!scn || !res) {
    return (
      <div className="card">
        <p className="lead">No scenarios available.</p>
      </div>
    );
  }

  const generateInsight = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await postJson<{ insight: WargameInsight }>("/api/wargame/insight", {
        session: state.session,
        scenarioType: scn.type,
        scenarioNarrative: interpolate(scn, state.session),
        postures: res.results.map((r) => ({
          name: r.posture.name,
          desc: r.posture.desc,
          composite: r.composite,
          subs: r.subs,
        })),
        winner: res.results.find((r) => r.posture.key === res.winner)?.posture.name ?? "",
      });
      setInsight(payload.insight);
      toast("Insight generated");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="h-row">
        <div>
          <div className="eyebrow">War-Game Lab</div>
          <h1>Strategy comparison</h1>
        </div>
      </div>

      <div className="card">
        <div className="flex" style={{ gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="fld" style={{ margin: 0, minWidth: 260 }}>
            <span className="lbl">Disruption scenario</span>
            <select value={activeId ?? ""} onChange={(e) => setScnId(e.target.value)}>
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.type}
                  {s.source === "ai" ? " · ✦ AI-Generated" : ""}
                </option>
              ))}
            </select>
          </label>
          <p className="lead" style={{ margin: 0, flex: 1, minWidth: 240 }}>
            The same disruption is run under three strategic postures. Each posture auto-selects
            decisions consistent with its philosophy; outcomes are scored on the standard weighted
            model.
          </p>
        </div>
        <div className="outcome" style={{ borderLeftColor: "var(--accent)" }}>
          <b>Scenario.</b> {interpolate(scn, state.session)}
        </div>
      </div>

      <div className="grid g3">
        {res.results.map((r) => (
          <PostureCard key={r.posture.key} r={r} winner={res.winner} />
        ))}
      </div>

      <div className="card">
        <h3>Side-by-side outcomes</h3>
        <table className="tbl">
          <thead>
            <tr>
              <th>Posture</th>
              <th>Cost idx</th>
              <th>Lead Δ</th>
              <th>Service</th>
              <th>Risk</th>
              <th>Resilience</th>
            </tr>
          </thead>
          <tbody>
            {res.results.map((r) => (
              <tr key={r.posture.key}>
                <td>
                  <b>{r.posture.name}</b>
                </td>
                <td>{signed(r.agg.cost, "%")}</td>
                <td>{signed(r.agg.lead, " d")}</td>
                <td>{signed(r.agg.service, "%")}</td>
                <td>
                  <RiskPill risk={r.agg.risk} />
                </td>
                <td>
                  <b>{r.composite}/100</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="divider" />
        <div className="h-row">
          <div>
            <div className="eyebrow">✦ AI Insight</div>
            <h3 style={{ margin: 0 }}>Verdict</h3>
          </div>
          <span className="badge ai">Grounded in live sources</span>
        </div>
        <p className="lead">
          Claude compares the three postures against what is happening in the market right now.
        </p>
        <div className="rb-actions">
          <AiActionButton
            label="✦ Generate AI Insight"
            loadingLabel="Researching…"
            loading={loading}
            onClick={generateInsight}
          />
        </div>
        <AiWorkingNote loading={loading} />
        <AiError message={error} />
        {insight && !loading && (
          <div className="rb-ai">
            <p>{insight.verdict}</p>
            <SourceList citations={insight.citations} />
          </div>
        )}
      </div>
    </>
  );
}
