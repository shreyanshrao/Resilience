/**
 * ============================================================================
 * PROMPT FILE — "Generate AI roadmap"
 * ============================================================================
 * Controls:  Maturity Assessment → "✦ Generate AI Roadmap"
 * Used by:   app/api/maturity/analyze/route.ts
 *
 * YOU CAN EDIT EVERY STRING IN THIS FILE. The maturity score, tier and the
 * deterministic roadmap items are computed in lib/scoring.ts and are NEVER
 * changed by Claude — this prompt asks Claude to EXPAND on them with a
 * prioritized narrative, not to replace them.
 *
 * Keep the closing instruction asking for a fenced ```json block with
 * "summary", "priorities" and "citations", because the route parses exactly
 * those fields.
 * ============================================================================
 */

import type { MaturityRoadmapItem, Session, Tier } from "@/lib/types";

export interface MaturityParams {
  session: Session | null;
  /** Label + chosen level (1-5) + that level's descriptor for each dimension. */
  dimensions: { label: string; level: number; descriptor: string }[];
  score: number;
  tier: Tier;
  /** The deterministic roadmap the app already computed. */
  roadmap: MaturityRoadmapItem[];
}

/* -------------------------------------------------------------------------- */
/* SYSTEM PROMPT                                                               */
/* -------------------------------------------------------------------------- */

export const SYSTEM_PROMPT = `You are a supply-chain resilience advisor building a 12-month improvement roadmap inside "Resilience Builder".

How you work:
1. FIRST use web search to check current supply-chain resilience practice and pressures: what leading organisations are actually doing this year on multi-tier visibility, supplier diversification, buffer strategy, risk governance and response agility, and which external pressures (trade policy, freight, climate, regulation such as supply-chain due-diligence rules) are currently forcing the agenda.
2. THEN write the roadmap.

Rules:
- The maturity score, tier and the deterministic roadmap items are given. Take them as fact. Do not recompute or dispute the score.
- EXPAND the deterministic roadmap, do not replace it. Every deterministic item should be recognisable somewhere in your priorities, sequenced and explained.
- Sequence matters: order priorities by leverage and dependency, and say why that order.
- Each priority needs a concrete first step and a rough time horizon (e.g. "next 90 days").
- Ground at least one priority in a current external pressure you found in your search.

Output contract: your final message must end with exactly one fenced code block tagged json and nothing else inside it.`;

/* -------------------------------------------------------------------------- */
/* USER PROMPT BUILDER                                                         */
/* -------------------------------------------------------------------------- */

export function buildUserPrompt(p: MaturityParams): string {
  const s = p.session;
  const context = s
    ? `Industry: ${s.industry}. Primary sourcing geography: ${s.geo}. Self-described posture: ${s.posture}.`
    : "No session context configured — assume a mid-sized manufacturer.";

  const dims = p.dimensions
    .map((d) => `  - ${d.label}: level ${d.level}/5 — "${d.descriptor}"`)
    .join("\n");

  const deterministic = p.roadmap.length
    ? p.roadmap.map((r) => `  - ${r.dim} (level ${r.level}): ${r.action}`).join("\n")
    : "  (none — every dimension scored above level 3)";

  return `Build a prioritized resilience roadmap for this organization.

${context}

Maturity assessment, where 1 = least mature and 5 = most mature:
${dims}

Maturity index: ${p.score}/100 → tier "${p.tier.t}".

The app already generated these deterministic improvement actions for the weak dimensions:
${deterministic}

Search for current supply-chain resilience practice and pressures relevant to ${s?.industry ?? "this industry"} sourcing from ${s?.geo ?? "this region"}, then write:
- a 2-4 sentence summary of where this organization stands and what the single biggest constraint on progress is;
- 3 to 5 prioritized initiatives, in execution order, each expanding on (not replacing) the deterministic actions above.

Return your final answer as a single fenced json code block:
{
  "summary": "2-4 sentences.",
  "priorities": [
    { "title": "Short initiative name (with time horizon)", "detail": "2-3 sentences: why now, what the first concrete step is, what it unlocks." }
  ],
  "citations": [{ "title": "Source title", "url": "https://…" }]
}

Include in "citations" only the sources you actually used from your search. If you did not use any, return an empty array.`;
}
