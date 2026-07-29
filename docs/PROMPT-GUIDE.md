# Prompt Guide — how the AI features work and how to change them

Resilience Builder talks to Claude directly. There is nothing to copy and nothing to paste:
every AI feature is a button that calls one of this app's own API routes, which calls the
Anthropic API server-side and returns structured JSON that the page renders.

```
  User clicks an action button
        ↓
  fetch("/api/…")                      (browser → your own Next.js server)
        ↓
  prompts/<feature>.ts                 (system prompt + user prompt are built here)
        ↓
  lib/anthropic.ts → Anthropic API     (with the server-side web search tool enabled)
        ↓
  lib/normalize.ts                     (validate / clamp / drop bad model output)
        ↓
  NextResponse.json(...)  →  UI renders the result in place
```

---

## The five prompt files

Each AI feature has exactly one prompt file. **The prompt files are the single source of truth** —
API routes import from them and never contain prompt text of their own.

| File | Feature | Route |
| --- | --- | --- |
| `prompts/generate-scenarios.ts` | AI Studio → Generate Scenarios / Make It Harder / Generate Themed Set | `POST /api/scenarios/generate` |
| `prompts/coach-run.ts` | Debrief → Analyze Run, AI Studio → AI Coach | `POST /api/coach` |
| `prompts/supplier-risk-analysis.ts` | Supplier Risk Profiler → Analyze Supplier | `POST /api/supplier-risk/analyze` |
| `prompts/maturity-roadmap.ts` | Maturity Assessment → Generate AI Roadmap | `POST /api/maturity/analyze` |
| `prompts/wargame-insight.ts` | War-Game Lab → Generate AI Insight | `POST /api/wargame/insight` |

Every file exports the same two things:

- `SYSTEM_PROMPT` — a string describing who Claude is for that feature and how it should behave.
- `buildUserPrompt(params)` — a function that assembles the request from the app's current state.

---

## Editing a prompt

Open the file, change the wording, save. In development the change is picked up on the next
request; in production, redeploy.

**Safe to change freely**

- Tone, persona, length, level of detail
- What Claude should research before answering
- Extra domain rules, jargon, house style
- The number of recommendations / priorities you want back

**Keep intact**

- The instruction to return **one fenced ` ```json ` code block** as the final answer
- The **field names** in the JSON example at the end of each prompt

Those two things are what the route parses. If you rename a field, the validator in
`lib/normalize.ts` will drop it and the UI will show a friendly "Claude replied but … was empty"
error rather than crashing. If you want different fields, change them in three places:
the prompt file, `lib/normalize.ts`, and `lib/types.ts`.

---

## Why fenced JSON rather than constrained decoding

Anthropic offers `output_config.format` for grammar-constrained JSON output, but it is
**incompatible with citations**, and the web search tool always emits citations. Grounding the
answers in live market data was the higher priority here, so every route:

1. enables the web search tool (`web_search_20250305`) with `tool_choice: "auto"`;
2. asks the model in the prompt to research first, then emit one fenced JSON block;
3. extracts the JSON defensively in `extractJson()` (fenced block → balanced braces → raw text),
   parsing in a `try/catch`;
4. validates the parsed value with `lib/normalize.ts` before it can reach the UI.

A bad model response therefore produces a readable inline error, never a crash.

---

## Model and search configuration

| Env var | Default | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | *(required)* | Your Anthropic API key. Server-side only. |
| `CLAUDE_MODEL` | `claude-sonnet-5` | Which model the AI features use. |
| `CLAUDE_WEB_SEARCH_MAX_USES` | `5` | Cap on web searches per request. Set `0` to disable grounding entirely. |

Other valid model values include `claude-opus-5` (most capable, slower and pricier) and
`claude-haiku-4-5-20251001` (fastest and cheapest).

Web search is billed by Anthropic in addition to tokens, so `CLAUDE_WEB_SEARCH_MAX_USES` is the
main cost lever if generation feels expensive.

---

## What Claude is *not* allowed to change

All scoring stays deterministic. Claude never touches:

- the 0–100 resilience score, the sub-scores or the composite maths (`lib/scoring.ts`)
- the supplier composite (5–25) or its tier
- the maturity index (20–100), its tier or the deterministic roadmap items
- the three war-game posture scores

Claude only **generates content** (scenarios) and **gives opinions** (coaching, risk brief,
roadmap narrative, war-game verdict) that sit alongside those numbers.

See `docs/SCENARIO-SCHEMA.md` for the canonical scenario shape.
