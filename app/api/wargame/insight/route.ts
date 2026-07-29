/**
 * POST /api/wargame/insight
 *
 * Body: { session, scenarioType, scenarioNarrative, postures[], winner }
 * Returns: { insight: { verdict, citations[] }, sources[] }
 *
 * Replaces the old hard-coded verdict sentence with a live comparison verdict
 * grounded in current market conditions via web search. The three posture
 * composite scores are computed in lib/scoring.ts and are never altered here.
 *
 * Prompt wording lives in prompts/wargame-insight.ts — edit it there.
 */
import { NextResponse } from "next/server";
import { callClaudeJson } from "@/lib/anthropic";
import { apiError, handleRouteError, readJsonBody, requireApiKey } from "@/lib/api-helpers";
import { normalizeWargameInsight } from "@/lib/normalize";
import {
  SYSTEM_PROMPT,
  buildUserPrompt,
  type WargameInsightParams,
} from "@/prompts/wargame-insight";

export const runtime = "nodejs";
export const maxDuration = 300;

type Body = Partial<WargameInsightParams>;

export async function POST(req: Request) {
  const guard = requireApiKey();
  if (guard) return guard;

  const body = await readJsonBody<Body>(req);
  if (!body) return apiError("Invalid request body.", 400);
  if (!body.scenarioType || !Array.isArray(body.postures) || body.postures.length < 2) {
    return apiError("Select a scenario first.", 400);
  }

  try {
    const { data, sources } = await callClaudeJson<unknown>({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt({
        session: body.session ?? null,
        scenarioType: body.scenarioType,
        scenarioNarrative: body.scenarioNarrative ?? "",
        postures: body.postures.map((p) => ({
          name: String(p.name ?? ""),
          desc: String(p.desc ?? ""),
          composite: Number(p.composite) || 0,
          subs: p.subs ?? { cost: 0, service: 0, lead: 0, risk: 0 },
        })),
        winner: body.winner ?? "",
      }),
      maxTokens: 4000,
      enableWebSearch: true,
    });

    const insight = normalizeWargameInsight(data);
    if (!insight) {
      return apiError("Claude replied but the verdict was empty. Please try again.", 502);
    }
    if (!insight.citations?.length) insight.citations = sources;

    return NextResponse.json({ insight, sources });
  } catch (err) {
    return handleRouteError(err);
  }
}
