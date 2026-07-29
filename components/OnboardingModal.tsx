"use client";
/**
 * The single onboarding modal: industry, geography and posture. Starting a
 * session clears any in-progress run, exactly as the original app did.
 */
import { useEffect, useState } from "react";
import { GEOGRAPHIES, INDUSTRIES, POSTURES } from "@/lib/builtin-scenarios";
import { useStore } from "@/lib/store";

export default function OnboardingModal({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { state, setState } = useStore();
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [geo, setGeo] = useState(GEOGRAPHIES[0]);
  const [posture, setPosture] = useState(POSTURES[0].key);

  useEffect(() => {
    if (!open) return;
    if (state.session) {
      setIndustry(state.session.industry);
      setGeo(state.session.geo);
      setPosture(state.session.posture);
    }
  }, [open, state.session]);

  if (!open) return null;

  const submit = () => {
    setState((prev) => ({
      ...prev,
      session: { industry, geo, posture, startedAt: Date.now() },
      current: null,
    }));
    onClose();
    onDone?.();
  };

  return (
    <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <div className="eyebrow">Session Initialization</div>
        <h2>Configure your war-game</h2>
        <p className="lead">
          Resilience Builder tailors scenarios — and every AI request — to your context. Set these
          once to begin; you can re-initialize anytime.
        </p>

        <label className="fld">
          <span className="lbl">1 · Industry / category</span>
          <select value={industry} onChange={(e) => setIndustry(e.target.value)}>
            {INDUSTRIES.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </label>

        <label className="fld">
          <span className="lbl">2 · Primary supply-chain geography</span>
          <select value={geo} onChange={(e) => setGeo(e.target.value)}>
            {GEOGRAPHIES.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>

        <div className="fld">
          <span className="lbl">3 · Current resilience posture</span>
          <div className="seg">
            {POSTURES.map((p) => (
              <button
                key={p.key}
                className={posture === p.key ? "on" : ""}
                title={p.desc}
                onClick={() => setPosture(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex" style={{ justifyContent: "flex-end", marginTop: 18 }}>
          <button className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={submit}>
            Begin session →
          </button>
        </div>
      </div>
    </div>
  );
}
