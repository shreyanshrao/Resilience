"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";

const GROUPS: { label: string; items: { href: string; icon: string; label: string }[] }[] = [
  {
    label: "Simulate",
    items: [
      { href: "/dashboard", icon: "▮", label: "Command Center" },
      { href: "/sim", icon: "◈", label: "Run Simulation" },
      { href: "/wargame", icon: "⚔", label: "War-Game Lab" },
    ],
  },
  {
    label: "Assess",
    items: [
      { href: "/profiler", icon: "◎", label: "Supplier Risk Profiler" },
      { href: "/maturity", icon: "▲", label: "Maturity Assessment" },
    ],
  },
  {
    label: "Library",
    items: [{ href: "/playbooks", icon: "▤", label: "Playbooks & History" }],
  },
  {
    label: "AI Engine",
    items: [{ href: "/studio", icon: "✦", label: "AI Studio" }],
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { state, ready } = useStore();

  return (
    <aside id="side">
      <div className="brand">
        <div className="logo">RB</div>
        <div>
          <b>Resilience Builder</b>
          <span>War-Game Console</span>
        </div>
      </div>

      {GROUPS.map((g) => (
        <div key={g.label}>
          <div className="navlbl">{g.label}</div>
          <nav className="nav">
            {g.items.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                className={pathname === it.href ? "active" : ""}
              >
                <span className="ic">{it.icon}</span> {it.label}
              </Link>
            ))}
          </nav>
        </div>
      ))}

      <div className="side-foot">
        <b>Simulation mode</b>
        <br />
        Scenario figures are training estimates. AI features query live sources at request time.{" "}
        {ready && state.session ? "Session active." : ""}
      </div>
    </aside>
  );
}
