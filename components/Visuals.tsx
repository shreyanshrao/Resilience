"use client";
/**
 * Small presentational building blocks ported from the original static app's
 * HTML-string helpers (gauge, radar, subBars, metric tiles, option cards,
 * trend strip, pills). They use the same class names as app/globals.css, so
 * the visual identity is unchanged.
 */
import React from "react";
import { clamp, signed } from "@/lib/scoring";
import type { RiskTier, ScenarioOption, SubScores } from "@/lib/types";

/* ------------------------------------------------------------------- gauge */

export function Gauge({ score }: { score: number }) {
  const r = 70;
  const c = 2 * Math.PI * r;
  const off = c * (1 - clamp(score, 0, 100) / 100);
  const col = score >= 80 ? "#1f9d6b" : score >= 65 ? "#2e6fb0" : score >= 50 ? "#c6851b" : "#c0392b";
  return (
    <div className="gauge">
      <svg viewBox="0 0 180 180" width={180} height={180}>
        <circle cx={90} cy={90} r={r} fill="none" stroke="#eef2f7" strokeWidth={14} />
        <circle
          cx={90}
          cy={90}
          r={r}
          fill="none"
          stroke={col}
          strokeWidth={14}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={off}
          transform="rotate(-90 90 90)"
        />
      </svg>
      <div
        className="num"
        style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}
      >
        <b style={{ color: col }}>{score}</b>
        <span>/ 100</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- sub-bars */

export function ScoreBars({ subs }: { subs: SubScores }) {
  const rows: [string, number, string][] = [
    ["Cost Efficiency", subs.cost, "30%"],
    ["Service Level", subs.service, "30%"],
    ["Lead-Time Mgmt", subs.lead, "20%"],
    ["Risk Reduction", subs.risk, "20%"],
  ];
  return (
    <>
      {rows.map(([label, val, wt]) => (
        <div className="subscore" key={label}>
          <div className="row">
            <span>
              {label} <span className="muted">· wt {wt}</span>
            </span>
            <b>{val} / 100</b>
          </div>
          <div className="bar">
            <i style={{ width: `${val}%` }} />
          </div>
        </div>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------- radar */

export function RadarChart({
  vals,
  labels,
  max,
  color,
}: {
  vals: number[];
  labels: string[];
  max: number;
  color: string;
}) {
  const n = vals.length;
  const cx = 130;
  const cy = 118;
  const R = 82;
  const pt = (i: number, rad: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
  };
  const rings = [0.25, 0.5, 0.75, 1].map((f) => vals.map((_, i) => pt(i, R * f).join(",")).join(" "));
  const poly = vals.map((v, i) => pt(i, R * clamp(v / max, 0, 1)).join(",")).join(" ");

  return (
    <svg viewBox="0 0 260 236" width={260} height={236}>
      {rings.map((p, i) => (
        <polygon key={`ring${i}`} points={p} fill="none" stroke="#e7edf3" strokeWidth={1} />
      ))}
      {labels.map((_, i) => {
        const [x, y] = pt(i, R);
        return <line key={`ax${i}`} x1={cx} y1={cy} x2={x} y2={y} stroke="#e7edf3" />;
      })}
      <polygon points={poly} fill={`${color}30`} stroke={color} strokeWidth={2} />
      {labels.map((l, i) => {
        const [lx, ly] = pt(i, R + 15);
        return (
          <text key={`lb${i}`} x={lx} y={ly} fontSize={9.5} fill="#9aa6cc" textAnchor="middle">
            {l}
          </text>
        );
      })}
    </svg>
  );
}

/* -------------------------------------------------------------------- pill */

export function RiskPill({ risk }: { risk: RiskTier }) {
  return <span className={`pill ${risk}`}>{risk}</span>;
}

/* ------------------------------------------------------------- metric tile */

export function MetricTile({ k, v, s }: { k: string; v: React.ReactNode; s: string }) {
  return (
    <div className="card tight">
      <div className="metric" style={{ border: 0, background: "transparent", padding: 0 }}>
        <div className="k">{k}</div>
        <div className="v">{v}</div>
        <div className="s">{s}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- option card */

function ImpactCell({ label, val, kind }: { label: string; val: number; kind: "cost" | "service" | "lead" }) {
  let cls = "neu";
  let txt = String(val);
  if (kind === "cost") {
    cls = val > 0 ? "neg" : val < 0 ? "pos" : "neu";
    txt = signed(val, "%");
  } else if (kind === "service") {
    cls = val > 0 ? "pos" : val < 0 ? "neg" : "neu";
    txt = signed(val, "%");
  } else {
    cls = val < 0 ? "pos" : val > 0 ? "neg" : "neu";
    txt = signed(val, " d");
  }
  return (
    <div className="cell">
      <div className="l">{label}</div>
      <div className={`n ${cls}`}>{txt}</div>
    </div>
  );
}

export function OptionCard({
  option,
  index,
  onChoose,
}: {
  option: ScenarioOption;
  index: number;
  onChoose: () => void;
}) {
  return (
    <div className="opt" onClick={onChoose} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onChoose(); }}>
      <div className="ttl">
        <span className="ix">{String.fromCharCode(65 + index)}</span>
        <span>{option.label}</span>
      </div>
      <div className="imp">
        <ImpactCell label="Cost" val={option.cost} kind="cost" />
        <ImpactCell label="Lead Time" val={option.lead} kind="lead" />
        <ImpactCell label="Service" val={option.service} kind="service" />
        <div className="cell">
          <div className="l">Risk</div>
          <div className="n">
            <RiskPill risk={option.risk} />
          </div>
        </div>
      </div>
      <div className="note">{option.note}</div>
    </div>
  );
}

/* -------------------------------------------------------------- trend strip */

export function TrendBars({ items }: { items: { type: string; score: number }[] }) {
  return (
    <div className="kpi-trend">
      {items.map((h, i) => (
        <i key={i} title={`${h.type}: ${h.score}`} style={{ height: `${Math.max(6, h.score)}%` }} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ layout */

export function PageHeader({
  eyebrow,
  title,
  right,
}: {
  eyebrow: string;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="h-row">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
      </div>
      {right}
    </div>
  );
}

export function Empty({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div className="empty">
      <div className="big">{icon}</div>
      {children}
    </div>
  );
}
