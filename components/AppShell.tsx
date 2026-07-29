"use client";
/**
 * App shell: sidebar + top context bar + the onboarding modal.
 *
 * Also exposes `useOnboarding()` so any page can ask for the session modal
 * (the Run Simulation and War-Game Lab pages require a session, exactly like
 * the original app's NAV_NEEDS_SESSION gate).
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import OnboardingModal from "./OnboardingModal";
import { ToastProvider } from "./Toast";
import { StoreProvider, useStore } from "@/lib/store";
import { round1 } from "@/lib/scoring";

interface OnboardingApi {
  open: (nextHref?: string) => void;
}
const OnboardingContext = createContext<OnboardingApi>({ open: () => {} });
export const useOnboarding = () => useContext(OnboardingContext);

function TopBar({ onNewSession }: { onNewSession: () => void }) {
  const { state, ready } = useStore();
  const s = state.session;
  const runs = state.history.length;
  const avg = runs ? round1(state.history.reduce((a, h) => a + h.score, 0) / runs) : "—";

  return (
    <div className="topbar">
      <div className="ctx">
        {!ready || !s ? (
          <span className="chip">No active session</span>
        ) : (
          <>
            <span className="chip dot">
              <b>{s.industry}</b>
            </span>
            <span className="chip">
              Region: <b>{s.geo}</b>
            </span>
            <span className="chip">
              Posture: <b>{s.posture}</b>
            </span>
            <span className="chip">
              Runs: <b>{runs}</b>
            </span>
            <span className="chip">
              Avg score: <b>{avg}</b>
            </span>
          </>
        )}
      </div>
      <button className="btn ghost sm" onClick={onNewSession}>
        ↻ New Session
      </button>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { state, ready } = useStore();
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [next, setNext] = useState<string | null>(null);

  // First visit with no session: prompt for context, like the original app.
  useEffect(() => {
    if (ready && !state.session) setModalOpen(true);
  }, [ready, state.session]);

  const open = useCallback((nextHref?: string) => {
    setNext(nextHref ?? null);
    setModalOpen(true);
  }, []);

  const api = useMemo<OnboardingApi>(() => ({ open }), [open]);

  return (
    <OnboardingContext.Provider value={api}>
      <div id="app">
        <Sidebar />
        <main id="main">
          <TopBar onNewSession={() => open()} />
          <div id="view">{children}</div>
        </main>
      </div>
      <OnboardingModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onDone={() => {
          if (next) {
            const target = next;
            setNext(null);
            router.push(target);
          }
        }}
      />
    </OnboardingContext.Provider>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <ToastProvider>
        <Shell>{children}</Shell>
      </ToastProvider>
    </StoreProvider>
  );
}
