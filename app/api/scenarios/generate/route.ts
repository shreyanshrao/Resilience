/**
 * POST /api/scenarios/generate
 *
 * Body: { mode: "standard" | "harder" | "themed", theme?, industry, geo, posture,
 *         existingIds: string[], existingTypes: string[], count?: number }
 * Returns: { scenarios: Scenario[], sources: {title,url}[] }
 *
 * Generates fresh disruption scenarios with Claude, grounded in current market
 * conditions via Anthropic's server-side web search tool, then sanitizes every
 * scenario with lib/normalize.ts before it is allowed near the browser.
 *
 * Prompt wording lives in prompts/generate-scenarios.ts — edit it there.
 */
import { NextResponse } from "next/server";
import { callClaudeJson } from "@/lib/anthropic";
import { apiError, handleRouteError, readJsonBody, requireApiKey } from "@/lib/api-helpers";
import { normalizeScenarioBatch } from "@/lib/normalize";
import { SYSTEM_PROMPT, buildUserPrompt, type GenerateMode } from "@/prompts/generate-scenarios";

export const runtime = "nodejs";
export const maxDuration = 300;

interface Body {
  mode?: GenerateMode;
  theme?: string;
  industry?: string;
  geo?: string;
  posture?: string;
  existingIds?: string[];
  existingTypes?: string[];
  count?: number;
}

const MODES: GenerateMode[] = ["standard", "harder", "themed"];

export async function POST(req: Request) {
  const guard = requireApiKey();
  if (guard) return guard;

  const body = await readJsonBody<Body>(req);
  if (!body) return apiError("Invalid request body.", 400);

  const mode: GenerateMode = MODES.includes(body.mode as GenerateMode)
    ? (body.mode as GenerateMode)
    : "standard";

  if (mode === "themed" && !body.theme?.trim()) {
    return apiError("Enter a theme (for example “climate & extreme weather”) first.", 400);
  }

  const existingIds = Array.isArray(body.existingIds) ? body.existingIds.map(String) : [];
  const existingTypes = Array.isArray(body.existingTypes) ? body.existingTypes.map(String) : [];
  const count = Math.min(Math.max(Number(body.count) || 3, 1), 5);

  try {
    const { data, sources } = await callClaudeJson<unknown>({
      system: SYSTEM_PROMPT,
      user: buildUserPrompt({
        industry: body.industry?.trim() || "a mid-sized manufacturer",
        geo: body.geo?.trim() || "a global supplier base",
        posture: body.posture?.trim() || "Moderate/Developing",
        mode,
        theme: body.theme?.trim(),
        existing: { ids: existingIds, types: existingTypes },
        count,
      }),
      maxTokens: 16000,
      enableWebSearch: true,
    });

    // Accept either a bare array or { scenarios: [...] }.
    const list = Array.isArray(data)
      ? data
      : ((data as { scenarios?: unknown })?.scenarios ?? []);

    const scenarios = normalizeScenarioBatch(list, existingIds);

    if (!scenarios.length) {
      return apiError(
        "Claude replied but none of the scenarios passed validation. Try again — or loosen the schema rules in prompts/generate-scenarios.ts.",
        502,
      );
    }

    return NextResponse.json({ scenarios, sources });
  } catch (err) {
    return handleRouteError(err);
  }
}
