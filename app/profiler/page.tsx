"use client";
/**
 * Supplier Risk Profiler.
 *
 * The 1-5 ratings, the composite (sum, 5-25) and the tier are deterministic
 * (lib/scoring.ts). "✦ Analyze Supplier" calls /api/supplier-risk/analyze and
 * renders Claude's market-grounded brief inline underneath them.
 */
import { useMemo, useState } from "react";
import { AiActionButton, AiError, AiWorkingNote, SourceList } from "@/components/AiAction";
import { RadarChart } from "@/components/Visuals";
import { useToast } from "@/components/Toast";
import { postJson } from "@/lib/ai-client";
import { useStore } from "@/lib/store";
import { PROFILER_DIMS, computeProfile } from "@/lib/scoring";
import type { SupplierRiskAnalysis } from "@/lib/types";

const RADAR_LABELS = ["Geo", "Single-src", "Financial", "Performance", "ESG"];

export default function ProfilerPage() {
  const { state, ready, setState } = useStore();
  const toast = useToast();

  const [name, setName] = useState("");
  const [vals, setVals] = useState<Record<string, number>>(() =>
    Object.fromEntries(PROFILER_DIMS.map((d) => [d.key, 1])),
  );
  const [analysis, setAnalysis] = useState<SupplierRiskAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const profile = useMemo(() => computeProfile(name || "Unnamed supplier", vals), [name, vals]);
  const radarVals = PROFILER_DIMS.map((d) => vals[d.key]);

  const setDim = (key: string, n: number) => {
    setVals((prev) => ({ ...prev, [key]: n }));
    setAnalysis(null);
  };

  const saveProfile = () => {
    const p = computeProfile(name || "Unnamed supplier", { ...vals });
    p.ai = analysis;
    setState((prev) => ({ ...prev, suppliers: [p, ...prev.suppliers].slice(0, 20) }));
    toast("Risk profile saved");
  };

  const analyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await postJson<{ analysis: SupplierRiskAnalysis }>(
        "/api/supplier-risk/analyze",
        {
          supplierName: name || "Unnamed supplier",
          session: state.session,
          dimensions: PROFILER_DIMS.map((d) => ({
            label: d.label,
            hint: d.hint,
            value: vals[d.key],
          })),
          composite: profile.composite,
          tier: profile.tier,
        },
      );
      setAnalysis(res.analysis);
      toast("Analysis complete");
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
          <div className="eyebrow">Supplier Risk Profiler</div>
          <h1>Five-dimension risk profile</h1>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <label className="fld">
            <span className="lbl">Supplier name</span>
            <input
              type="text"
              placeholder="e.g., NorthBridge Components"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setAnalysis(null);
              }}
            />
          </label>
          <p className="lead" style={{ fontSize: 13 }}>
            Rate each dimension from 1 (low risk) to 5 (critical risk).
          </p>
          {PROFILER_DIMS.map((d) => (
            <div className="fld" key={d.key}>
              <span className="lbl">
                {d.label}
                <br />
                <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
                  {d.hint}
                </span>
              </span>
              <div className="scale">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    className={vals[d.key] === n ? "on" : ""}
                    onClick={() => setDim(d.key, n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="rb-actions">
            <button className="btn primary" onClick={saveProfile}>
              Save risk profile
            </button>
            <AiActionButton
              label="✦ Analyze Supplier"
              loadingLabel="Researching…"
              loading={loading}
              onClick={analyze}
              variant="ghost"
            />
          </div>
          <AiWorkingNote loading={loading} />
          <AiError message={error} />
        </div>

        <div className="card">
          <div className="h-row">
            <h3 style={{ margin: 0 }}>Risk profile</h3>
            <span
              className="tier"
              style={{ background: `${profile.tier.color}1a`, color: profile.tier.color }}
            >
              {profile.tier.t}
            </span>
          </div>
          <div style={{ textAlign: "center" }}>
            <RadarChart vals={radarVals} labels={RADAR_LABELS} max={5} color={profile.tier.color} />
          </div>
          <div className="flex" style={{ justifyContent: "center", gap: 18, marginTop: 4 }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: profile.tier.color }}>
                {profile.composite}
                <span style={{ fontSize: 14, color: "var(--muted)" }}>/25</span>
              </div>
              <div className="muted" style={{ fontSize: 12 }}>
                Composite vulnerability
              </div>
            </div>
          </div>
          <div className="divider" />
          <table className="tbl">
            <thead>
              <tr>
                <th>Dimension</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {PROFILER_DIMS.map((d) => (
                <tr key={d.key}>
                  <td>{d.label}</td>
                  <td>
                    <b>{vals[d.key]}</b>/5
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {analysis && !loading && (
            <div className="rb-ai">
              <div className="rb-ai-head">
                <div className="eyebrow">✦ Claude risk brief</div>
                <span className="badge ai">Grounded in live sources</span>
              </div>
              {analysis.narrative && <p>{analysis.narrative}</p>}
              {analysis.recommendations.length > 0 && (
                <>
                  <h4>Recommendations</h4>
                  <ul>
                    {analysis.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </>
              )}
              <SourceList citations={analysis.citations} />
            </div>
          )}
        </div>
      </div>

      {state.suppliers.length > 0 && (
        <div className="card">
          <h3>Profiled suppliers</h3>
          <table className="tbl">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Composite</th>
                <th>Tier</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {state.suppliers.map((s, i) => (
                <tr key={`${s.name}-${s.date}-${i}`}>
                  <td>
                    <b>{s.name}</b>
                  </td>
                  <td>{s.composite}/25</td>
                  <td>
                    <span className={`pill ${s.tier.cls ?? "Neutral"}`}>{s.tier.t}</span>
                  </td>
                  <td>{new Date(s.date).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
