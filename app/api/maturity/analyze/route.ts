/**
 * POST /api/maturity/analyze
 *
 * Body: { session, dimensions[{label,level,descriptor}], score, tier, roadmap[] }
 * Returns: { analysis: { summary, priorities[], citations[] }, sources[] }
 *
 * Expands the deterministic maturity roadmap into a prioritized narrative
 * roadmap grounded in current supply-chain resilience practice via web search.
 * The maturity score, tier and deterministic roadmap items are computed in
 * lib/scoring.ts and are never altered here.
 *
 * Prompt wording lives in prompts/maturity-roadmap.ts — edit it there.
 */
import { NextResponse } from "next/server";
import { callClaudeJson } from "@/lib/anthropic";
import { apiError, handleRouteError, readJsonBody, requireApiKey } from "@/lib/api-helpers";
import { normalizeMaturityAnalysis } from "@/lib/normalize";
import { SYSTEM_PROMPT, buildUserPrompt, type MaturityParams } from "@/prompts/maturity-roadmap";

export const runtime = "nodejs";
export const maxDuration = 300;

type Body = Partial<MaturityParams>;

export async function POST(req: Request) {
  const guard = requireApiKey();
  if (guard) return guard;

  const body = await readJsonBody<Body>(req);
  if (!body) return apiError("Invalid request body.", 400);
  if (!Array.isArray(body.dimensions) || !body.dimensions.length) {
    return apiError("Complete the maturity assessment first.", 400);
  }

  try {
    const { data, sources } = await callClaudeJson<unknown>({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt({
        session: body.session ?? null,
        dimensions: body.dimensions.map((d) => ({
          label: String(d.label ?? ""),
          level: Number(d.level) || 1,
          descriptor: String(d.descriptor ?? ""),
        })),
        score: Number(body.score) || 0,
        tier: body.tier ?? { t: "Developing", color: "#c6851b" },
        roadmap: Array.isArray(body.roadmap) ? body.roadmap : [],
      }),
      maxTokens: 6000,
      enableWebSearch: true,
    });

    const analysis = normalizeMaturityAnalysis(data);
    if (!analysis) {
      return apiError("Claude replied but the roadmap was empty. Please try again.", 502);
    }
    if (!analysis.citations?.length) analysis.citations = sources;

    return NextResponse.json({ analysis, sources });
  } catch (err) {
    return handleRouteError(err);
  }
}
