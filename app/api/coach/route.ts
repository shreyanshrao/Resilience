/**
 * POST /api/coach
 *
 * Body: { session, scenarioType, score, bench, subs, decisions[] }
 * Returns: { coaching: { title, body }, sources: {title,url}[] }
 *
 * Reviews the player's most recent run and returns a short coaching note,
 * grounded in current market conditions via web search.
 *
 * Prompt wording lives in prompts/coach-run.ts — edit it there.
 */
import { NextResponse } from "next/server";
import { callClaudeJson } from "@/lib/anthropic";
import { apiError, handleRouteError, readJsonBody, requireApiKey } from "@/lib/api-helpers";
import { normalizeCoaching } from "@/lib/normalize";
import { SYSTEM_PROMPT, buildUserPrompt, type CoachParams } from "@/prompts/coach-run";

export const runtime = "nodejs";
export const maxDuration = 300;

type Body = Partial<CoachParams>;

export async function POST(req: Request) {
  const guard = requireApiKey();
  if (guard) return guard;

  const body = await readJsonBody<Body>(req);
  if (!body) return apiError("Invalid request body.", 400);
  if (!body.scenarioType || !Array.isArray(body.decisions) || !body.decisions.length) {
    return apiError("Complete a simulation first — there is no run to coach on yet.", 400);
  }

  try {
    const { data, sources } = await callClaudeJson<unknown>({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt({
        session: body.session ?? null,
        scenarioType: body.scenarioType,
        score: Number(body.score) || 0,
        bench: body.bench ?? { optimal: 0, industry: 60, previous: null },
        subs: body.subs ?? { cost: 0, service: 0, lead: 0, risk: 0 },
        decisions: body.decisions.map(String),
      }),
      maxTokens: 4000,
      enableWebSearch: true,
    });

    const coaching = normalizeCoaching(data);
    if (!coaching) {
      return apiError("Claude replied but the coaching note was empty. Please try again.", 502);
    }

    return NextResponse.json({ coaching, sources });
  } catch (err) {
    return handleRouteError(err);
  }
}
