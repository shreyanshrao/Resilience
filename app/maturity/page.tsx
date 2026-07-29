"use client";
/**
 * Maturity Assessment.
 *
 * The 1-5 levels, the 20-100 index, the tier and the deterministic roadmap are
 * all computed in lib/scoring.ts. "✦ Generate AI Roadmap" calls
 * /api/maturity/analyze and renders a prioritized narrative roadmap underneath
 * them — it expands the deterministic roadmap, it never replaces it.
 */
import { useEffect, useMemo, useState } from "react";
import { AiActionButton, AiError, AiWorkingNote, SourceList } from "@/components/AiAction";
import { RadarChart } from "@/components/Visuals";
import { useToast } from "@/components/Toast";
import { postJson } from "@/lib/ai-client";
import { useStore } from "@/lib/store";
import { MATURITY_DIMS, computeMaturity } from "@/lib/scoring";
import type { MaturityRoadmapAnalysis } from "@/lib/types";

const RADAR_LABELS = ["Visibility", "Diversify", "Buffers", "Governance", "Agility"];

export default function MaturityPage() {
  const { state, ready, setState } = useStore();
  const toast = useToast();

  const [vals, setVals] = useState<Record<string, number>>(() =>
    Object.fromEntries(MATURITY_DIMS.map((d) => [d.key, 3])),
  );
  const [analysis, setAnalysis] = useState<MaturityRoadmapAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Restore the saved assessment once localStorage has been read.
  useEffect(() => {
    if (!ready || hydrated) return;
    if (state.maturity) {
      setVals((prev) => {
        const next = { ...prev };
        MATURITY_DIMS.forEach((d) => {
          const v = state.maturity?.vals[d.key];
          if (v) next[d.key] = v;
        });
        return next;
      });
    }
    setHydrated(true);
  }, [ready, hydrated, state.maturity]);

  const maturity = useMemo(() => computeMaturity(vals), [vals]);
  const radarVals = MATURITY_DIMS.map((d) => vals[d.key]);

  const setDim = (key: string, n: number) => {
    setVals((prev) => ({ ...prev, [key]: n }));
    setAnalysis(null);
  };

  const saveAssessment = () => {
    setState((prev) => ({ ...prev, maturity: computeMaturity(vals) }));
    toast("Assessment saved");
  };

  const generateRoadmap = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await postJson<{ analysis: MaturityRoadmapAnalysis }>("/api/maturity/analyze", {
        session: state.session,
        dimensions: MATURITY_DIMS.map((d) => ({
          label: d.label,
          level: vals[d.key],
          descriptor: d.levels[vals[d.key] - 1],
        })),
        score: maturity.score,
        tier: maturity.tier,
        roadmap: maturity.roadmap,
      });
      setAnalysis(res.analysis);
      toast("Roadmap generated");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error.");
    } finally {
      setLoading(false);
    }
  };

  if (!ready) {
    return (
      <div className="card">
        <p className="lead">Loading…</p>
      </div>
    );
  }

  return (
    <>
      <div className="h-row">
        <div>
          <div className="eyebrow">Maturity Assessment</div>
          <h1>Resilience maturity</h1>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <p className="lead" style={{ fontSize: 13 }}>
            Select the level that best describes your organization on each dimension (1 = least
            mature, 5 = most mature).
          </p>
          {MATURITY_DIMS.map((d) => (
            <div className="fld" key={d.key}>
              <span className="lbl">{d.label}</span>
              <div className="scale">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    className={vals[d.key] === n ? "on" : ""}
                    title={d.levels[n - 1]}
                    onClick={() => setDim(d.key, n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                {d.levels[vals[d.key] - 1]}
              </div>
            </div>
          ))}
          <div className="rb-actions">
            <button className="btn primary" onClick={saveAssessment}>
              Save assessment
            </button>
            <AiActionButton
              label="✦ Generate AI Roadmap"
              loadingLabel="Researching…"
              loading={loading}
              onClick={generateRoadmap}
              variant="ghost"
            />
          </div>
          <AiWorkingNote loading={loading} />
          <AiError message={error} />
        </div>

        <div className="card">
          <div className="h-row">
            <h3 style={{ margin: 0 }}>Maturity index</h3>
            <span
              className="tier"
              style={{ background: `${maturity.tier.color}1a`, color: maturity.tier.color }}
            >
              {maturity.tier.t}
            </span>
          </div>
          <div style={{ textAlign: "center" }}>
            <RadarChart
              vals={radarVals}
              labels={RADAR_LABELS}
              max={5}
              color={maturity.tier.color}
            />
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 34, fontWeight: 800, color: maturity.tier.color }}>
              {maturity.score}
              <span style={{ fontSize: 14, color: "var(--muted)" }}>/100</span>
            </div>
          </div>
          <div className="divider" />
          <div style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            Improvement roadmap
          </div>
          {maturity.roadmap.length ? (
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {maturity.roadmap.map((r, i) => (
                <li key={i} style={{ marginBottom: 6 }}>
                  <b>{r.dim}</b> (level {r.level}): {r.action}
                </li>
              ))}
            </ul>
          ) : (
            <p className="lead">
              Strong across all dimensions — focus on sustaining and rehearsing. Consider regular
              war-gaming to keep playbooks sharp.
            </p>
          )}

          {analysis && !loading && (
            <div className="rb-ai">
              <div className="rb-ai-head">
                <div className="eyebrow">✦ Claude roadmap</div>
                <span className="badge ai">Grounded in live sources</span>
              </div>
              {analysis.summary && <p>{analysis.summary}</p>}
              {analysis.priorities.length > 0 && (
                <ol>
                  {analysis.priorities.map((p, i) => (
                    <li key={i}>
                      <b>{p.title}</b>
                      {p.detail ? ` — ${p.detail}` : ""}
                    </li>
                  ))}
                </ol>
              )}
              <SourceList citations={analysis.citations} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
