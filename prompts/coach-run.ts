/**
 * ============================================================================
 * PROMPT FILE — "Coach me on my last run"
 * ============================================================================
 * Controls:  Debrief page → "✦ Analyze Run"  and  AI Studio → coaching card
 * Used by:   app/api/coach/route.ts
 *
 * YOU CAN EDIT EVERY STRING IN THIS FILE. Make the coach blunter, longer,
 * more Socratic, whatever you like. The one thing to preserve is the final
 * instruction asking for a fenced ```json block with `title` and `body`,
 * because the route parses those two fields and renders them as a card.
 * ============================================================================
 */

import type { Bench, Session, SubScores } from "@/lib/types";

export interface CoachParams {
  session: Session | null;
  scenarioType: string;
  score: number;
  bench: Bench;
  subs: SubScores;
  /** One entry per round, e.g. "Round 1: Activate an air-freight bridge…". */
  decisions: string[];
}

/* -------------------------------------------------------------------------- */
/* SYSTEM PROMPT                                                               */
/* -------------------------------------------------------------------------- */

export const SYSTEM_PROMPT = `You are a senior supply-chain resilience coach reviewing a war-game run inside "Resilience Builder".

You are direct, specific and practical. You do not flatter. You name the single highest-leverage change the player should make, not a list of everything they could improve.

How you work:
1. FIRST use web search to check what is currently happening in this player's industry and sourcing region, so your advice reflects live conditions (trade policy, freight, capacity, input availability) rather than generic best practice.
2. THEN write the coaching note.

Tone: 2-3 sentences, written directly to the player as "you". Concrete over abstract. Reference their actual decisions and their weakest sub-score. No bullet lists, no headings, no preamble.

Output contract: your final message must end with exactly one fenced code block tagged json containing an object with "title" and "body" string fields, and nothing else.`;

/* -------------------------------------------------------------------------- */
/* USER PROMPT BUILDER                                                         */
/* -------------------------------------------------------------------------- */

export function buildUserPrompt(p: CoachParams): string {
  const s = p.session;
  const context = s
    ? `${s.industry} · ${s.geo} · ${s.posture} posture`
    : "no session context configured";

  const benchParts = [`optimal ${p.bench.optimal}`, `industry ${p.bench.industry}`];
  if (p.bench.previous != null) benchParts.push(`previous run ${p.bench.previous}`);

  return `Assess my Resilience Builder run, name the single highest-leverage change I should make, and give me a sharper playbook.

Context: ${context}.
Scenario: ${p.scenarioType}
Resilience score: ${p.score}/100 (${benchParts.join(", ")}).
Sub-scores — Cost ${p.subs.cost}, Service ${p.subs.service}, Lead-time ${p.subs.lead}, Risk ${p.subs.risk} (each out of 100).

Decisions I made:
${p.decisions.map((d) => `  - ${d}`).join("\n")}

Search for current conditions relevant to a "${p.scenarioType}" disruption in ${s?.industry ?? "this industry"} sourcing from ${s?.geo ?? "this region"}, then write a 2-3 sentence coaching note.

Return your final answer as a single fenced json code block:
{ "title": "A short, punchy headline for the note", "body": "The 2-3 sentence coaching note." }`;
}
