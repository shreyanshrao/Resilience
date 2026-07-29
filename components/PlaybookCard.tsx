"use client";
import type { Playbook } from "@/lib/types";

function Section({ title, items }: { title: string; items: string[] }) {
  if (!items?.length) return null;
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>{title}</div>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        {items.map((i, idx) => (
          <li key={idx} style={{ marginBottom: 5 }}>
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PlaybookCard({ pb }: { pb: Playbook }) {
  return (
    <div className="card">
      <div className="h-row">
        <div>
          <div className="eyebrow">Mitigation Playbook</div>
          <h2 style={{ margin: 0 }}>{pb.type}</h2>
        </div>
        <span className="chip">
          {new Date(pb.date).toLocaleDateString()} · {pb.score}/100
        </span>
      </div>
      <Section title="Decisions made" items={pb.decisions} />
      <Section title="Positive outcomes" items={pb.positives} />
      <Section title="Mistakes & gaps" items={pb.mistakes} />
      <Section title="Recommended response strategy" items={pb.recommended} />
      <Section title="Best practices for this disruption type" items={pb.bestPractices} />
      <Section title="Lessons learned" items={pb.lessons} />
    </div>
  );
}
