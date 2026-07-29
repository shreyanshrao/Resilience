/**
 * SERVER-ONLY helpers shared by every route handler under app/api/**.
 *
 * The contract every route follows:
 *   1. Validate the API key is configured -> 500 with a friendly message.
 *   2. Build the prompt from prompts/*.ts (never inline prompt text).
 *   3. Call Claude with web search enabled.
 *   4. Validate/sanitize the parsed JSON with lib/normalize.ts.
 *   5. Return NextResponse.json(payload) or { error: string }.
 * A raw exception must never reach the client.
 */
import "server-only";
import { NextResponse } from "next/server";
import { ClaudeParseError, MissingApiKeyError, hasApiKey } from "./anthropic";
import type { ApiError } from "./types";

export function apiError(message: string, status: number): NextResponse<ApiError> {
  return NextResponse.json({ error: message }, { status });
}

/** Guard used at the top of every route. Returns a response to bail out with, or null. */
export function requireApiKey(): NextResponse<ApiError> | null {
  if (hasApiKey()) return null;
  return apiError(
    "AI features are not configured. Add ANTHROPIC_API_KEY to .env.local (local development) or to your Vercel Environment Variables, then restart the app.",
    503,
  );
}

/** Turns any thrown value into a safe, human-readable JSON error response. */
export function handleRouteError(err: unknown): NextResponse<ApiError> {
  if (err instanceof MissingApiKeyError) return apiError(err.message, 503);
  if (err instanceof ClaudeParseError) return apiError(err.message, 502);

  // Anthropic SDK errors expose `status`; surface a useful message without leaking internals.
  const e = err as { status?: number; message?: string; name?: string };
  if (typeof e?.status === "number") {
    if (e.status === 401) {
      return apiError("Anthropic rejected the API key. Check the value of ANTHROPIC_API_KEY.", 502);
    }
    if (e.status === 429) {
      return apiError("Anthropic rate limit reached. Wait a moment and try again.", 429);
    }
    if (e.status === 400) {
      return apiError(
        `Anthropic rejected the request: ${e.message ?? "bad request"}. If you changed CLAUDE_MODEL, check the model name is valid.`,
        502,
      );
    }
    return apiError(`Anthropic API error (${e.status}). Please try again.`, 502);
  }

  // The SDK surfaces network failures as a plain "Connection error."
  if (typeof e?.message === "string" && /connection error|fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(e.message)) {
    return apiError(
      "Could not reach the Anthropic API. Check the server's network access and try again.",
      502,
    );
  }

  console.error("[resilience-builder] unexpected route error:", err);
  return apiError("Something went wrong talking to Claude. Please try again.", 500);
}

/** Reads and JSON-parses a request body without ever throwing. */
export async function readJsonBody<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}
