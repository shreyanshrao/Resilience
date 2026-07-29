"use client";
/**
 * Client-side persisted state.
 *
 * The app deliberately has no accounts and no backend database: everything the
 * user does lives in localStorage under a single key, exactly as the original
 * static app did. The only thing that changed in v2 is that AI content
 * (`aiScenarios`, `coaching`) is now populated by calling the /api routes
 * instead of by hand-editing cowork-data.js.
 *
 * Everything here is SSR-safe: the first render always returns the empty
 * state, and localStorage is read in an effect after mount.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BUILTIN_SCENARIOS } from "./builtin-scenarios";
import type { AppState, Scenario } from "./types";

const STORE_KEY = "rb_state_v2";

export function freshState(): AppState {
  return {
    session: null,
    current: null,
    history: [],
    playbooks: [],
    suppliers: [],
    maturity: null,
    aiScenarios: [],
    coaching: null,
  };
}

interface StoreValue {
  state: AppState;
  /** True once localStorage has been read — use it to avoid hydration flashes. */
  ready: boolean;
  setState: (updater: (prev: AppState) => AppState) => void;
  reset: () => void;
  /** Built-ins + AI scenarios, de-duplicated by id. */
  scenarios: Scenario[];
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setInternal] = useState<AppState>(freshState);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);

  // Load once on mount.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (raw) setInternal({ ...freshState(), ...(JSON.parse(raw) as Partial<AppState>) });
    } catch {
      /* corrupt or unavailable storage — start fresh */
    }
    readyRef.current = true;
    setReady(true);
  }, []);

  // Persist on every change, but never before the initial load has happened
  // (otherwise the empty default would wipe real saved data).
  useEffect(() => {
    if (!readyRef.current || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
      /* quota or private mode — persistence is best-effort */
    }
  }, [state]);

  const setState = useCallback((updater: (prev: AppState) => AppState) => {
    setInternal((prev) => updater(prev));
  }, []);

  const reset = useCallback(() => setInternal(freshState()), []);

  /**
   * Merge built-ins with AI-generated scenarios. Mirrors the old mergeCowork()
   * behaviour: AI entries are appended, ids are de-duplicated, anything
   * malformed has already been dropped server-side by lib/normalize.ts.
   */
  const scenarios = useMemo<Scenario[]>(() => {
    const seen = new Set(BUILTIN_SCENARIOS.map((s) => s.id));
    const out = [...BUILTIN_SCENARIOS];
    state.aiScenarios.forEach((s, i) => {
      if (!s || !s.type || !Array.isArray(s.rounds) || !s.rounds.length) return;
      let id = s.id || `ai-${i}`;
      let n = 1;
      while (seen.has(id)) id = `${s.id || "ai"}-${++n}`;
      seen.add(id);
      out.push({ ...s, id, source: "ai" });
    });
    return out;
  }, [state.aiScenarios]);

  const value = useMemo<StoreValue>(
    () => ({ state, ready, setState, reset, scenarios }),
    [state, ready, setState, reset, scenarios],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

/** Convenience selector for the current session. */
export function useSession() {
  return useStore().state.session;
}
