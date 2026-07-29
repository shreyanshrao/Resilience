"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOnboarding } from "@/components/AppShell";
import { Empty, MetricTile, TrendBars } from "@/components/Visuals";
import { useStore } from "@/lib/store";
import { round1 } from "@/lib/scoring";

const CAPS: [string, string, string, string][] = [
  ["◈", "Run Simulation", "Play an immersive disruption scenario with quantified decision trade-offs and live scoring.", "/sim"],
  ["⚔", "War-Game Lab", "Run one disruption under multiple strategies and compare outcomes side by side.", "/wargame"],
  ["◎", "Supplier Risk Profiler", "Score a supplier across five risk dimensions, then get a market-grounded risk brief from Claude.", "/profiler"],
  ["▲", "Maturity Assessment", "Benchmark your resilience across five dimensions and generate a prioritized AI roadmap.", "/maturity"],
  ["▤", "Playbooks & History", "Review generated mitigation playbooks and your score trend over time.", "/playbooks"],
  ["✦", "AI Studio", "Generate fresh scenarios and get coaching — Claude answers directly in the app.", "/studio"],
];

function CapCard({ cap }: { cap: [string, string, string, string] }) {
  const router = useRouter();
  return (
    <div className="card" style={{ cursor: "pointer" }} onClick={() => router.push(cap[3])}>
      <div className="flex">
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            background: "rgba(255,255,255,.05)",
            color: "var(--accent)",
            display: "grid",
            placeItems: "center",
            fontSize: 20,
          }}
        >
          {cap[0]}
        </div>
        <h3 style={{ margin: 0 }}>{cap[1]}</h3>
      </div>
      <p className="lead" style={{ marginTop: 10 }}>
        {cap[2]}
      </p>
      <div style={{ color: "var(--accent)", fontWeight: 600, fontSize: 13.5 }}>Open →</div>
    </div>
  );
}

export default function DashboardPage() {
  const { state, ready } = useStore();
  const onboarding = useOnboarding();

  if (!ready) {
    return (
      <div className="card">
        <p className="lead">Loading your console…</p>
      </div>
    );
  }

  if (!state.session) {
    return (
      <>
        <div
          className="card"
          style={{ background: "linear-gradient(120deg,#102945,#1c4a78)", color: "#fff", border: 0 }}
        >
          <div className="eyebrow" style={{ color: "#9fc4ea" }}>
            Resilience Builder
          </div>
          <h1 style={{ color: "#fff", fontSize: 30, maxWidth: 680 }}>
            Stress-test your supply chain before reality does.
          </h1>
          <p style={{ color: "#d6e6f5", maxWidth: 680 }}>
            An interactive war-gaming console for procurement and supply-chain leaders. Practice
            disruption response, quantify every trade-off, and build rehearsed playbooks — all
            before a real disruption hits.
          </p>
          <button
            className="btn primary"
            style={{ marginTop: 8, background: "#fff", color: "#13355a" }}
            onClick={() => onboarding.open("/sim")}
          >
            Initialize session →
          </button>
        </div>
        <div className="grid g3">
          {CAPS.map((c) => (
            <CapCard key={c[3]} cap={c} />
          ))}
        </div>
        <p className="disabled-note">
          Scenario financial figures are simulation training estimates. AI features query live
          sources at request time.
        </p>
      </>
    );
  }

  const runs = state.history.length;
  const avg = runs ? round1(state.history.reduce((a, h) => a + h.score, 0) / runs) : 0;
  const best = runs ? Math.max(...state.history.map((h) => h.score)) : 0;
  const trend = state.history.slice(-12);
  const mat = state.maturity;
  const coach = state.coaching;

  return (
    <>
      <div className="h-row">
        <div>
          <div className="eyebrow">Command Center</div>
          <h1>Welcome back, strategist.</h1>
        </div>
        <Link className="btn primary" href="/sim">
          ◈ Run a simulation
        </Link>
      </div>

      {coach && (
        <div className="card" style={{ border: "1.5px solid rgba(124,196,255,.35)" }}>
          <div className="eyebrow">✦ Note from your AI coach</div>
          <h3 style={{ margin: ".2em 0" }}>{coach.title || "Coaching"}</h3>
          <p className="lead" style={{ whiteSpace: "pre-wrap", maxWidth: 820 }}>
            {coach.body}
          </p>
        </div>
      )}

      <div className="grid g4">
        <MetricTile k="Scenarios run" v={runs} s="completed" />
        <MetricTile k="Average score" v={runs ? `${avg} /100` : "—"} s="across runs" />
        <MetricTile k="Best score" v={runs ? `${best} /100` : "—"} s="personal best" />
        <MetricTile k="Suppliers profiled" v={state.suppliers.length} s="risk profiles" />
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="h-row">
            <h3>Resilience score trend</h3>
            <span className="badge">
              {runs} run{runs === 1 ? "" : "s"}
            </span>
          </div>
          {trend.length ? (
            <>
              <TrendBars items={trend} />
              <div className="bench" style={{ marginTop: 10 }}>
                <span>
                  Latest: <b>{trend[trend.length - 1].score}</b>
                </span>
                <span>
                  Avg: <b>{avg}</b>
                </span>
                <span>
                  Best: <b>{best}</b>
                </span>
              </div>
            </>
          ) : (
            <Empty icon="◴">
              No runs yet. Launch your first scenario to start building a track record.
            </Empty>
          )}
        </div>

        <div className="card">
          <div className="h-row">
            <h3>Resilience maturity</h3>
            {mat && (
              <span className="tier" style={{ background: `${mat.tier.color}1a`, color: mat.tier.color }}>
                {mat.tier.t}
              </span>
            )}
          </div>
          {mat ? (
            <>
              <div className="flex">
                <div style={{ fontSize: 40, fontWeight: 800, color: "var(--navy)" }}>
                  {mat.score}
                  <span style={{ fontSize: 16, color: "var(--muted)" }}> /100</span>
                </div>
                <div className="muted" style={{ marginLeft: 14 }}>
                  Maturity index across 5 dimensions. {mat.roadmap.length} improvement action
                  {mat.roadmap.length === 1 ? "" : "s"} recommended.
                </div>
              </div>
              <Link className="btn ghost sm" style={{ marginTop: 12 }} href="/maturity">
                View assessment →
              </Link>
            </>
          ) : (
            <Empty icon="▲">
              No assessment yet.
              <br />
              <Link className="btn ghost sm" style={{ marginTop: 10 }} href="/maturity">
                Run maturity assessment →
              </Link>
            </Empty>
          )}
        </div>
      </div>

      <h3 style={{ marginTop: 6 }}>Modules</h3>
      <div className="grid g3">
        {CAPS.map((c) => (
          <CapCard key={c[3]} cap={c} />
        ))}
      </div>
    </>
  );
}
