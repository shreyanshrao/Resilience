/**
 * POST /api/supplier-risk/analyze
 *
 * Body: { supplierName, session, dimensions[{label,hint,value}], composite, tier }
 * Returns: { analysis: { narrative, recommendations[], citations[] }, sources[] }
 *
 * Writes a short vendor risk brief around the deterministic 1-5 ratings the
 * user entered, grounded in current market conditions via web search. The
 * composite score and tier are computed client-side in lib/scoring.ts and are
 * never altered here.
 *
 * Prompt wording lives in prompts/supplier-risk-analysis.ts — edit it there.
 */
import { NextResponse } from "next/server";
import { callClaudeJson } from "@/lib/anthropic";
import { apiError, handleRouteError, readJsonBody, requireApiKey } from "@/lib/api-helpers";
import { normalizeSupplierAnalysis } from "@/lib/normalize";
import {
  SYSTEM_PROMPT,
  buildUserPrompt,
  type SupplierRiskParams,
} from "@/prompts/supplier-risk-analysis";

export const runtime = "nodejs";
export const maxDuration = 300;

type Body = Partial<SupplierRiskParams>;

export async function POST(req: Request) {
  const guard = requireApiKey();
  if (guard) return guard;

  const body = await readJsonBody<Body>(req);
  if (!body) return apiError("Invalid request body.", 400);
  if (!Array.isArray(body.dimensions) || !body.dimensions.length) {
    return apiError("Rate the five risk dimensions first.", 400);
  }

  try {
    const { data, sources } = await callClaudeJson<unknown>({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt({
        supplierName: body.supplierName?.trim() || "Unnamed supplier",
        session: body.session ?? null,
        dimensions: body.dimensions.map((d) => ({
          label: String(d.label ?? ""),
          hint: String(d.hint ?? ""),
          value: Number(d.value) || 1,
        })),
        composite: Number(body.composite) || 0,
        tier: body.tier ?? { t: "Moderate Risk", color: "#c6851b" },
      }),
      maxTokens: 4000,
      enableWebSearch: true,
    });

    const analysis = normalizeSupplierAnalysis(data);
    if (!analysis) {
      return apiError("Claude replied but the analysis was empty. Please try again.", 502);
    }
    // Fall back to the sources Claude actually opened if it did not cite any itself.
    if (!analysis.citations?.length) analysis.citations = sources;

    return NextResponse.json({ analysis, sources });
  } catch (err) {
    return handleRouteError(err);
  }
}
