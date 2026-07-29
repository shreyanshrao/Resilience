/**
 * ============================================================================
 * PROMPT FILE — "Analyze supplier with Claude"
 * ============================================================================
 * Controls:  Supplier Risk Profiler → "✦ Analyze Supplier"
 * Used by:   app/api/supplier-risk/analyze/route.ts
 *
 * YOU CAN EDIT EVERY STRING IN THIS FILE. The deterministic 1-5 ratings, the
 * composite score and the risk tier are computed in lib/scoring.ts and are
 * NEVER changed by Claude — this prompt only produces the narrative and the
 * recommendations shown underneath them.
 *
 * Keep the closing instruction asking for a fenced ```json block with
 * "narrative", "recommendations" and "citations", because the route parses
 * exactly those fields.
 * ============================================================================
 */

import type { Session, Tier } from "@/lib/types";

export interface SupplierRiskParams {
  supplierName: string;
  session: Session | null;
  /** Label + 1-5 rating for each of the five profiler dimensions. */
  dimensions: { label: string; hint: string; value: number }[];
  composite: number;
  tier: Tier;
}

/* -------------------------------------------------------------------------- */
/* SYSTEM PROMPT                                                               */
/* -------------------------------------------------------------------------- */

export const SYSTEM_PROMPT = `You are a supply-chain risk analyst writing a short vendor risk brief inside "Resilience Builder".

How you work:
1. FIRST use web search to establish what is actually happening right now in the relevant industry, category and sourcing region: supplier financial distress patterns, trade and tariff exposure, logistics and capacity conditions, input availability, regulatory and ESG pressure. If the supplier the user named is a real, publicly known company, look for current news about it; if it is not, treat it as representative of its category and ground the analysis in category-level conditions instead.
2. THEN write the brief.

Rules:
- The user's five dimension ratings and the composite score are given. Take them as fact. Do not recompute, re-score or contradict them — explain what they mean in today's market.
- Be specific. Name the mechanism by which each high-rated dimension turns into a real cost or outage.
- Recommendations must be actions a procurement lead could start this quarter, not platitudes.
- Never state a real named company is insolvent, failing or under investigation unless your search actually found reporting to that effect.

Output contract: your final message must end with exactly one fenced code block tagged json and nothing else inside it.`;

/* -------------------------------------------------------------------------- */
/* USER PROMPT BUILDER                                                         */
/* -------------------------------------------------------------------------- */

export function buildUserPrompt(p: SupplierRiskParams): string {
  const s = p.session;
  const context = s
    ? `Industry: ${s.industry}. Primary sourcing geography: ${s.geo}. Current resilience posture: ${s.posture}.`
    : "No session context configured — assume a mid-sized manufacturer.";

  const dims = p.dimensions
    .map((d) => `  - ${d.label} (${d.hint}): ${d.value}/5`)
    .join("\n");

  return `Write a risk brief for this supplier.

Supplier: ${p.supplierName}
${context}

Risk ratings, where 1 = low risk and 5 = critical risk:
${dims}

Composite vulnerability: ${p.composite}/25 → tier "${p.tier.t}".

Search for current market conditions relevant to this supplier and category, then write:
- a risk narrative of 3-5 sentences explaining what this profile means in today's conditions and where it is most likely to bite first;
- 2 to 4 concrete recommendations.

Return your final answer as a single fenced json code block:
{
  "narrative": "3-5 sentences.",
  "recommendations": ["Action 1", "Action 2"],
  "citations": [{ "title": "Source title", "url": "https://…" }]
}

Include in "citations" only the sources you actually used from your search. If you did not use any, return an empty array.`;
}
