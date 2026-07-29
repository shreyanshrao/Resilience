"use client";
/**
 * AI Studio — the live-Claude hub, and the app's only AI-content page.
 *
 * Every card here is an action button that calls an /api route, waits, and
 * renders Claude's answer in place:
 *   Generate Scenarios / Make It Harder / Generate Themed Set -> /api/scenarios/generate
 *   Analyze Run                                               -> /api/coach
 */
import { useState } from "react";
import Link from "next/link";
import { AiActionButton, AiError, AiWorkingNote, SourceList } from "@/components/AiAction";
import { Empty } from "@/components/Visuals";
import { useToast } from "@/components/Toast";
import { postJson } from "@/lib/ai-client";
import { useStore } from "@/lib/store";
import type { Citation, CoachingNote, Scenario } from "@/lib/types";

type GenMode = "standard" | "harder" | "themed";

export default function StudioPage() {
  const { state, ready, setState, scenarios } = useStore();
  const toast = useToast();

  const [genLoading, setGenLoading] = useState<GenMode | null>(null);
  const [genError, setGenError] = useState<string | null>(null);
  const [lastBatch, setLastBatch] = useState<Scenario[] | null>(null);
  const [lastSources, setLastSources] = useState<Citation[]>([]);
  const [theme, setTheme] = useState("");

  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  if (!ready) {
    return (
      <div className="card">
        <p className="lead">Loading…</p>
      </div>
    );
  }

  const s = state.session;
  const sessionCtx = s
    ? `${s.industry} · ${s.geo} · ${s.posture} posture`
    : "your context (start a session to tailor it)";
  const aiCount = state.aiScenarios.length;
  const hasRun = state.playbooks.length > 0;

  /* ------------------------------------------------- generate scenarios */

  const generate = async (mode: GenMode) => {
    if (mode === "themed" && !theme.trim()) {
      setGenError("Enter a theme first, for example “cyberattack” or “climate & extreme weather”.");
      return;
    }
    setGenLoading(mode);
    setGenError(null);
    setLastBatch(null);
    try {
      const res = await postJson<{ scenarios: Scenario[]; sources: Citation[] }>(
        "/api/scenarios/generate",
        {
          mode,
          theme: mode === "themed" ? theme.trim() : undefined,
          industry: s?.industry,
          geo: s?.geo,
          posture: s?.posture,
          existingIds: scenarios.map((x) => x.id),
          existingTypes: scenarios.map((x) => x.type),
          count: 3,
        },
      );
      setState((prev) => ({ ...prev, aiScenarios: [...prev.aiScenarios, ...res.scenarios] }));
      setLastBatch(res.scenarios);
      setLastSources(res.sources ?? []);
      toast(
        `${res.scenarios.length} scenario${res.scenarios.length === 1 ? "" : "s"} generated`,
      );
    } catch (e) {
      setGenError(e instanceof Error ? e.message : "Unknown error.");
    } finally {
      setGenLoading(null);
    }
  };

  /* ------------------------------------------------------------ coaching */

  const analyzeRun = async () => {
    const pb = state.playbooks[0];
    if (!pb) return;
    setCoachLoading(true);
    setCoachError(null);
    try {
      const res = await postJson<{ coaching: CoachingNote }>("/api/coach", {
        session: state.session,
        scenarioType: pb.type,
        score: pb.score,
        bench: pb.bench,
        subs: pb.subs,
        decisions: pb.decisions,
      });
      setState((prev) => ({ ...prev, coaching: res.coaching }));
      toast("Analysis complete");
    } catch (e) {
      setCoachError(e instanceof Error ? e.message : "Unknown error.");
    } finally {
      setCoachLoading(false);
    }
  };

  const clearGenerated = () => {
    setState((prev) => ({ ...prev, aiScenarios: [], coaching: null }));
    setLastBatch(null);
    setLastSources([]);
    toast("Generated content cleared");
  };

  const busy = genLoading !== null;

  return (
    <>
      <div className="h-row">
        <div>
          <div className="eyebrow">AI Engine</div>
          <h1>AI Studio</h1>
        </div>
        <span className="chip dot">
          <b>{aiCount}</b>&nbsp;AI scenario{aiCount === 1 ? "" : "s"} in your library
        </span>
      </div>

      <div className="card" style={{ border: "1.5px solid rgba(124,196,255,.35)" }}>
        <div className="eyebrow">How this works</div>
        <h3 style={{ margin: ".2em 0" }}>Claude runs inside the app</h3>
        <p className="lead" style={{ maxWidth: 820 }}>
          Every button here calls the Claude API directly from this app&apos;s server and renders
          the answer below it — no separate chat window, no page reload. Requests are grounded
          with live web search, so scenarios and advice reflect current market conditions rather
          than only training data.
        </p>
        <p className="lead" style={{ maxWidth: 820 }}>
          Prompt wording lives in the <code>prompts/</code> folder — one file per feature. Edit
          those files to change how Claude behaves; you never need to touch app logic.
        </p>
        <div className="rb-setup">
          AI features require <code>ANTHROPIC_API_KEY</code>. Locally, add it to{" "}
          <code>.env.local</code> and restart <code>npm run dev</code>. On Vercel, add it under
          Project Settings → Environment Variables and redeploy. If it is missing, the buttons
          below will say so instead of failing silently.
        </div>
      </div>

      <div className="grid g2">
        {/* ---------------------------------------------- generate scenarios */}
        <div className="card">
          <div className="h-row">
            <h3 style={{ margin: 0 }}>① Generate fresh scenarios</h3>
            <span className="badge ai">Grounded in live sources</span>
          </div>
          <p className="lead">
            Three new disruption scenarios tailored to {sessionCtx}, distinct from everything
            already in your library.
          </p>
          <div className="rb-actions">
            <AiActionButton
              label="✦ Generate Scenarios"
              loadingLabel="Generating…"
              loading={genLoading === "standard"}
              disabled={busy}
              onClick={() => generate("standard")}
            />
            <AiActionButton
              label="✦ Make It Harder"
              loadingLabel="Generating…"
              loading={genLoading === "harder"}
              disabled={busy}
              onClick={() => generate("harder")}
              variant="ghost"
            />
          </div>
          <AiWorkingNote
            loading={genLoading === "standard" || genLoading === "harder"}
            text="Claude is researching current conditions and writing scenarios — this usually takes 40-90 seconds."
          />
        </div>

        {/* ------------------------------------------------------- themed set */}
        <div className="card">
          <div className="h-row">
            <h3 style={{ margin: 0 }}>② Theme a set</h3>
            <span className="badge ai">Grounded in live sources</span>
          </div>
          <p className="lead">
            Focus the next three scenarios on a specific risk area.
          </p>
          <label className="fld">
            <span className="lbl">Focus area</span>
            <input
              type="text"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              placeholder="e.g., climate & extreme weather, cyberattack, port labor action"
            />
          </label>
          <div className="rb-actions">
            <AiActionButton
              label="✦ Generate Themed Set"
              loadingLabel="Generating…"
              loading={genLoading === "themed"}
              disabled={busy}
              onClick={() => generate("themed")}
            />
          </div>
          <AiWorkingNote
            loading={genLoading === "themed"}
            text="Claude is researching this theme and writing scenarios — this usually takes 40-90 seconds."
          />
        </div>
      </div>

      <AiError message={genError} />

      {lastBatch && lastBatch.length > 0 && (
        <div className="card">
          <div className="h-row">
            <div>
              <div className="eyebrow">✦ Just generated</div>
              <h3 style={{ margin: 0 }}>
                {lastBatch.length} new scenario{lastBatch.length === 1 ? "" : "s"} added to your
                library
              </h3>
            </div>
            <Link className="btn ghost sm" href="/sim">
              Play them →
            </Link>
          </div>
          <div className="grid g3">
            {lastBatch.map((sc) => (
              <div className="card tight" key={sc.id}>
                <div className="flex" style={{ justifyContent: "space-between" }}>
                  <span className="badge ai">Level {sc.difficulty} · ✦ AI-Generated</span>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {sc.rounds.length} rounds
                  </span>
                </div>
                <h3 style={{ margin: ".4em 0 .2em", fontSize: 16 }}>{sc.type}</h3>
                <p className="lead" style={{ fontSize: 13 }}>
                  {sc.supplier} · {sc.component}
                </p>
                <p className="muted" style={{ fontSize: 12.5 }}>
                  {sc.narrative.slice(0, 160)}
                  {sc.narrative.length > 160 ? "…" : ""}
                </p>
              </div>
            ))}
          </div>
          <SourceList citations={lastSources} />
        </div>
      )}

      {/* ------------------------------------------------------------ coach */}
      <div className="card">
        <div className="h-row">
          <div>
            <div className="eyebrow">③ Get coached on your last run</div>
            <h3 style={{ margin: 0 }}>AI Coach</h3>
          </div>
          <span className="badge ai">Grounded in live sources</span>
        </div>
        {hasRun ? (
          <>
            <p className="lead">
              Your most recent run: <b>{state.playbooks[0].type}</b> ·{" "}
              {state.playbooks[0].score}/100. Claude assesses your decisions and names the single
              highest-leverage change.
            </p>
            <div className="rb-actions">
              <AiActionButton
                label="✦ Analyze Run"
                loadingLabel="Analyzing…"
                loading={coachLoading}
                onClick={analyzeRun}
              />
            </div>
            <AiWorkingNote loading={coachLoading} />
            <AiError message={coachError} />
            {state.coaching && !coachLoading && (
              <div className="rb-ai">
                <h4>{state.coaching.title}</h4>
                <p>{state.coaching.body}</p>
              </div>
            )}
          </>
        ) : (
          <Empty icon="◴">
            Complete a simulation first, then come back for AI coaching on your decisions.
            <br />
            <Link className="btn ghost sm" style={{ marginTop: 10 }} href="/sim">
              Run a simulation →
            </Link>
          </Empty>
        )}
      </div>

      {/* --------------------------------------------------------- library */}
      <div className="card">
        <div className="h-row">
          <h3 style={{ margin: 0 }}>Your AI-generated library</h3>
          {aiCount > 0 && (
            <button className="btn ghost sm" onClick={clearGenerated}>
              Clear generated content
            </button>
          )}
        </div>
        {aiCount ? (
          <table className="tbl">
            <thead>
              <tr>
                <th>Scenario</th>
                <th>Focus</th>
                <th>Level</th>
                <th>Rounds</th>
              </tr>
            </thead>
            <tbody>
              {state.aiScenarios.map((sc, i) => (
                <tr key={`${sc.id}-${i}`}>
                  <td>
                    <b>{sc.type}</b>
                  </td>
                  <td>{sc.focus}</td>
                  <td>{sc.difficulty}</td>
                  <td>{sc.rounds.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="lead">
            Nothing generated yet. Generated scenarios are saved in your browser and appear
            everywhere the built-ins do — the launcher grid, the war-game selector and the
            escalation ordering.
          </p>
        )}
      </div>
    </>
  );
}
