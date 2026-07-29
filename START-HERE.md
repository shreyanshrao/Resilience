# Start Here — Resilience Builder

A supply-chain war-gaming console: practice disruption response, quantify every trade-off, and
build rehearsed playbooks before a real disruption hits — with Claude built straight into the app.

This is a **Next.js app**. You need Node.js 18.18+ (Node 20 or 22 recommended) and, for the AI
features, an Anthropic API key.

---

## 1. Install

From this folder:

```bash
npm install
```

## 2. Add your API key

Copy the example env file and paste your key into it.

```bash
cp .env.example .env.local
```

PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Then open `.env.local` and fill in:

```
ANTHROPIC_API_KEY=sk-ant-...
```

Get a key at <https://platform.claude.com/> → **API keys**.

> The key is read only by this app's server. It is never sent to the browser, and `.env.local` is
> git-ignored so it will not be committed.

Optional extras you can set in the same file:

```
CLAUDE_MODEL=claude-sonnet-5             # default. Also: claude-opus-5, claude-haiku-4-5-20251001
CLAUDE_WEB_SEARCH_MAX_USES=5             # searches per AI request; 0 disables live grounding
```

## 3. Run it

```bash
npm run dev
```

Open <http://localhost:3000>. You will be asked for your industry, geography and current resilience
posture — that context tailors both the scenarios and every AI request.

If you skip step 2, everything except the AI buttons still works; the AI buttons will tell you the
key is missing.

---

## What you can do

| Page | What it does |
| --- | --- |
| **Command Center** | Your score trend, maturity index and the latest AI coaching note. |
| **Run Simulation** | Play a disruption scenario round by round. Every option shows its cost / lead-time / service / risk impact before you commit. Finish to get a resilience score and a mitigation playbook. |
| **War-Game Lab** | Run one disruption under three sourcing postures side by side, then hit **✦ Generate AI Insight** for a verdict grounded in current market conditions. |
| **Supplier Risk Profiler** | Rate a supplier on five risk dimensions for a composite score, then hit **✦ Analyze Supplier** for a market-grounded risk brief and recommendations. |
| **Maturity Assessment** | Score yourself on five resilience dimensions, then hit **✦ Generate AI Roadmap** for a prioritized 12-month plan. |
| **Playbooks & History** | Every playbook you have generated, plus your score trend. |
| **AI Studio** | **✦ Generate Scenarios**, **✦ Make It Harder**, **✦ Generate Themed Set** and **✦ Analyze Run**. |

Every AI button calls Claude directly and renders the answer in the page. There is nothing to copy
and nothing to paste.

---

## Changing how Claude behaves

Each AI feature has its own prompt file in `prompts/`. Edit the wording, save, and the next request
uses it — no app logic to touch. See [`docs/PROMPT-GUIDE.md`](docs/PROMPT-GUIDE.md).

---

## Deploying

Push to GitHub and import the repo into Vercel, then add `ANTHROPIC_API_KEY` under
**Project Settings → Environment Variables** and redeploy. Full instructions in
[`README.md`](README.md).

---

## Notes

- Your data lives in your browser (`localStorage`, key `rb_state_v2`). No accounts, no database.
- Scenario financial figures are simulation training estimates. AI features query live sources at
  request time and show which ones they used.
- `web-app-legacy/` contains the original single-file HTML version, kept for reference. The
  `cowork/` folder is obsolete and safe to delete.
