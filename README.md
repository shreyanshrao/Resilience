# Resilience Builder

A supply-chain war-gaming console for procurement and supply-chain leaders. Play through
disruption scenarios, quantify every trade-off, benchmark supplier risk and organizational
maturity, and build rehearsed playbooks — with Claude generating fresh content and grounded
analysis directly inside the app.

Built with **Next.js (App Router) + TypeScript**, deployable to **Vercel** as-is.

---

## Quick start

```bash
npm install
cp .env.example .env.local        # then paste your Anthropic API key into it
npm run dev                        # http://localhost:3000
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

The app works without an API key — every deterministic feature (scenarios, scoring, playbooks,
profiler, maturity, war-game) runs entirely client-side. Without a key, the AI buttons return a
clear "add your ANTHROPIC_API_KEY" message instead of failing silently.

---

## Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `ANTHROPIC_API_KEY` | **yes** (for AI features) | — | Your Anthropic API key. Get one at <https://platform.claude.com/>. |
| `CLAUDE_MODEL` | no | `claude-sonnet-5` | Which model the AI features use. Also valid: `claude-opus-5`, `claude-haiku-4-5-20251001`. |
| `CLAUDE_WEB_SEARCH_MAX_USES` | no | `5` | Cap on Anthropic web searches per AI request. Set `0` to turn grounding off. |

The key is **read only on the server**, inside the route handlers under `app/api/`. Nothing in this
project uses a `NEXT_PUBLIC_` prefix, so the key is never bundled into the browser. `.env.local` and
every other `.env*.local` file is git-ignored.

---

## Deploying to Vercel

1. Push this repository to GitHub / GitLab / Bitbucket.
2. In Vercel, **Add New → Project** and import the repo. Vercel auto-detects Next.js; no build
   settings need changing and `next.config.js` requires no special configuration.
3. Before (or right after) the first deploy, go to
   **Project Settings → Environment Variables** and add:
   - `ANTHROPIC_API_KEY` = your key (Production, Preview and Development)
   - optionally `CLAUDE_MODEL` and `CLAUDE_WEB_SEARCH_MAX_USES`
4. Redeploy so the new variables are picked up.

The five API routes deploy as Vercel Functions automatically. Each declares
`export const maxDuration = 300`, which is within the 300-second limit on all Vercel plans —
scenario generation with web search can take 40–90 seconds, so a short timeout would cut it off.

---

## What is AI-powered, and what is not

Claude never touches the maths. All scoring is deterministic and lives in `lib/scoring.ts`.

**Deterministic (no API key needed)**

- The five built-in scenarios and full scenario play-through
- Resilience score, sub-scores, optimal path, benchmarks, playbook generation
- Supplier composite (5–25) and risk tier
- Maturity index (20–100), tier and the baseline improvement roadmap
- The three war-game posture simulations and their scores
- localStorage persistence of your session, history, playbooks, suppliers and maturity

**AI-powered (needs `ANTHROPIC_API_KEY`)**

| Where | Button | Route |
| --- | --- | --- |
| AI Studio | ✦ Generate Scenarios | `POST /api/scenarios/generate` (`mode: "standard"`) |
| AI Studio | ✦ Make It Harder | `POST /api/scenarios/generate` (`mode: "harder"`) |
| AI Studio | ✦ Generate Themed Set | `POST /api/scenarios/generate` (`mode: "themed"`) |
| AI Studio / Debrief | ✦ Analyze Run | `POST /api/coach` |
| Supplier Risk Profiler | ✦ Analyze Supplier | `POST /api/supplier-risk/analyze` |
| Maturity Assessment | ✦ Generate AI Roadmap | `POST /api/maturity/analyze` |
| War-Game Lab | ✦ Generate AI Insight | `POST /api/wargame/insight` |

Every one of these enables Anthropic's server-side **web search** tool, so answers are grounded in
current market conditions rather than only training data. Sources are shown under each result.

There is no copy-and-paste anywhere: click a button → the app calls Claude → the answer renders in
the page.

---

## Editing the prompts

Every AI feature has its own prompt file in `prompts/`. Change the wording there and the app picks
it up — no app logic to touch.

```
prompts/
  generate-scenarios.ts      scenario generation (all three modes)
  coach-run.ts               post-run coaching note
  supplier-risk-analysis.ts  supplier risk brief
  maturity-roadmap.ts        prioritized maturity roadmap
  wargame-insight.ts         war-game comparison verdict
```

Each file exports `SYSTEM_PROMPT` and `buildUserPrompt(params)` and carries a comment header
explaining what it controls. The one thing to keep when editing: the instruction asking Claude to
return a single fenced ` ```json ` block with the documented field names, since the routes parse and
validate that JSON.

See **[`docs/PROMPT-GUIDE.md`](docs/PROMPT-GUIDE.md)** for the full explanation and
**[`docs/SCENARIO-SCHEMA.md`](docs/SCENARIO-SCHEMA.md)** for the canonical scenario shape.

---

## Project layout

```
app/
  layout.tsx                          shell (sidebar + top bar), imports globals.css
  globals.css                         the dark "war-game console" design system
  page.tsx                            redirects to /dashboard
  dashboard/  sim/  wargame/
  profiler/   maturity/  playbooks/
  studio/                             the AI hub
  api/
    scenarios/generate/route.ts
    coach/route.ts
    supplier-risk/analyze/route.ts
    maturity/analyze/route.ts
    wargame/insight/route.ts
components/                           Sidebar, AppShell, OnboardingModal, Toast,
                                      AiAction, Visuals (gauge/radar/bars/cards), PlaybookCard
lib/
  anthropic.ts                        server-only Claude client (+ web search, JSON extraction)
  api-helpers.ts                      shared route guards and error handling
  types.ts                            shared TypeScript types
  scoring.ts                          all pure scoring functions
  builtin-scenarios.ts                the five built-in scenarios
  normalize.ts                        server-side sanitizer for AI output
  store.tsx                           localStorage-backed React store (SSR-safe)
  ai-client.ts                        browser fetch wrapper for the /api routes
prompts/                              the five editable prompt files
docs/
  PROMPT-GUIDE.md                     how the AI plumbing works
  SCENARIO-SCHEMA.md                  canonical scenario shape
  Resilience_Builder_Execution_Blueprint.docx
web-app-legacy/                       the original single-file static app, kept for reference
cowork/                               obsolete; safe to delete
```

---

## Data and privacy

There are no accounts and no database. Your session, run history, playbooks, supplier profiles,
maturity assessment and AI-generated scenarios are stored in your browser's `localStorage` under the
key `rb_state_v2`. Clearing site data resets the app.

AI requests send only the relevant slice of that state (your industry/geography/posture, the
ratings or decisions in question) to the Anthropic API through this app's own server.

---

## Legacy version

`web-app-legacy/` holds the original self-contained `index.html` plus the old `cowork-data.js`
bridge file, unmodified, for reference or rollback. They are not part of the build.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server on <http://localhost:3000> |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | Next.js lint |
