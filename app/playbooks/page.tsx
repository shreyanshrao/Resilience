"use client";
import Link from "next/link";
import PlaybookCard from "@/components/PlaybookCard";
import { Empty, TrendBars } from "@/components/Visuals";
import { useStore } from "@/lib/store";

export default function PlaybooksPage() {
  const { state, ready } = useStore();

  if (!ready) {
    return (
      <div className="card">
        <p className="lead">Loading…</p>
      </div>
    );
  }

  const h = state.history;

  return (
    <>
      <div className="h-row">
        <div>
          <div className="eyebrow">Playbooks & History</div>
          <h1>Your resilience record</h1>
        </div>
      </div>

      {h.length > 0 && (
        <div className="card">
          <div className="h-row">
            <h3>Score history</h3>
            <span className="badge">{h.length} runs</span>
          </div>
          <TrendBars items={h.slice(-16)} />
        </div>
      )}

      {state.playbooks.length ? (
        state.playbooks.map((pb, i) => <PlaybookCard key={`${pb.scenarioId}-${pb.date}-${i}`} pb={pb} />)
      ) : (
        <div className="card">
          <Empty icon="▤">
            No playbooks yet. Complete a simulation to generate your first mitigation playbook.
            <br />
            <Link className="btn primary" style={{ marginTop: 12 }} href="/sim">
              Run a simulation →
            </Link>
          </Empty>
        </div>
      )}
    </>
  );
}
