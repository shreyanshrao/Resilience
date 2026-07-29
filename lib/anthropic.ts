/**
 * SERVER-ONLY Claude client wrapper.
 *
 * This module reads `ANTHROPIC_API_KEY` from process.env and must therefore
 * never be imported from a Client Component. It is only imported by the route
 * handlers under `app/api/**​/route.ts`, which Next.js always runs on the
 * server. No value from here is ever serialized to the browser, and no
 * NEXT_PUBLIC_ variable is used anywhere in the project.
 *
 * Environment variables
 *   ANTHROPIC_API_KEY            required — your Anthropic API key
 *   CLAUDE_MODEL                 optional — defaults to "claude-sonnet-5"
 *   CLAUDE_WEB_SEARCH_MAX_USES   optional — defaults to 5, set 0 to disable search
 */
import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export const DEFAULT_MODEL = "claude-sonnet-5";

/** Thrown when the key is missing so routes can answer 500 with a friendly message. */
export class MissingApiKeyError extends Error {
  readonly code = "missing_api_key";
  constructor() {
    super(
      "ANTHROPIC_API_KEY is not configured. Add it to .env.local for local development, or to Vercel Project Settings → Environment Variables after deploying.",
    );
    this.name = "MissingApiKeyError";
  }
}

/** Thrown when Claude answers but we cannot get usable JSON out of the reply. */
export class ClaudeParseError extends Error {
  readonly code = "bad_model_output";
  constructor(message: string) {
    super(message);
    this.name = "ClaudeParseError";
  }
}

export function hasApiKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function getModel(): string {
  return process.env.CLAUDE_MODEL?.trim() || DEFAULT_MODEL;
}

function webSearchMaxUses(): number {
  const raw = process.env.CLAUDE_WEB_SEARCH_MAX_USES?.trim();
  if (!raw) return 5;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 15) : 5;
}

function client(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) throw new MissingApiKeyError();
  return new Anthropic({ apiKey });
}

export interface CallClaudeOptions {
  system: string;
  user: string;
  maxTokens?: number;
  /**
   * Enables Anthropic's server-side web search tool so the answer is grounded
   * in current market information rather than only training data.
   */
  enableWebSearch?: boolean;
}

export interface CallClaudeResult {
  text: string;
  /** Sources Claude actually consulted, extracted from web_search_tool_result blocks. */
  sources: { title: string; url: string }[];
  raw: Anthropic.Messages.Message;
}

/**
 * The web search tool definition.
 *
 * We deliberately use the `web_search_20250305` version with the default
 * `direct` caller: it is the most broadly supported variant and does not
 * require the model to support programmatic tool calling (later versions
 * route search through code execution by default, which not every model
 * supports and which would 400 on those models).
 */
function webSearchTool() {
  return {
    type: "web_search_20250305" as const,
    name: "web_search" as const,
    max_uses: webSearchMaxUses(),
  };
}

type ContentBlock = Anthropic.Messages.ContentBlock;

function collectText(content: ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Messages.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

function collectSources(content: ContentBlock[]): { title: string; url: string }[] {
  const out: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  for (const block of content) {
    // Server tool results are typed loosely across SDK versions, so read defensively.
    const b = block as unknown as { type?: string; content?: unknown };
    if (b.type !== "web_search_tool_result" || !Array.isArray(b.content)) continue;
    for (const r of b.content) {
      const item = r as { url?: unknown; title?: unknown };
      if (typeof item.url !== "string" || seen.has(item.url)) continue;
      seen.add(item.url);
      out.push({ url: item.url, title: typeof item.title === "string" ? item.title : item.url });
    }
  }
  return out.slice(0, 8);
}

/**
 * Single entry point every API route uses to talk to Claude.
 *
 * Handles the `pause_turn` stop reason (long-running searches) by replaying the
 * paused assistant message back unchanged, exactly as the Anthropic docs
 * prescribe, up to a small number of continuations.
 */
export async function callClaude(opts: CallClaudeOptions): Promise<CallClaudeResult> {
  const anthropic = client();
  const model = getModel();
  const maxTokens = opts.maxTokens ?? 8000;
  const useSearch = opts.enableWebSearch !== false && webSearchMaxUses() > 0;

  const messages: Anthropic.Messages.MessageParam[] = [{ role: "user", content: opts.user }];
  const allContent: ContentBlock[] = [];

  let message: Anthropic.Messages.Message | null = null;

  for (let turn = 0; turn < 4; turn++) {
    message = await anthropic.messages.create({
      model,
      max_tokens: maxTokens,
      system: opts.system,
      messages,
      ...(useSearch ? { tools: [webSearchTool()], tool_choice: { type: "auto" as const } } : {}),
    });
    allContent.push(...message.content);
    if (message.stop_reason !== "pause_turn") break;
    // Send the paused assistant turn straight back to resume the search loop.
    messages.push({ role: "assistant", content: message.content });
  }

  if (!message) throw new ClaudeParseError("Claude returned no response.");

  return { text: collectText(allContent), sources: collectSources(allContent), raw: message };
}

/**
 * Pull a JSON value out of Claude's final text.
 *
 * Because the web search tool always attaches citations, Anthropic's
 * `output_config.format` (constrained JSON decoding) cannot be combined with
 * it — citations and strict JSON schemas are mutually exclusive. So the
 * prompts instruct Claude to research first and then emit a single fenced
 * ```json block, and we extract it here, defensively:
 *   1. prefer a fenced ```json block
 *   2. fall back to any fenced block
 *   3. fall back to the outermost balanced {...} or [...] in the text
 * Anything unparseable raises ClaudeParseError, which routes turn into a
 * friendly error the UI can render instead of crashing.
 */
export function extractJson<T = unknown>(text: string): T {
  const candidates: string[] = [];

  const fenced = [...text.matchAll(/```(?:json|JSON)?\s*\n([\s\S]*?)```/g)];
  for (const m of fenced) candidates.push(m[1]);

  const balanced = (open: string, close: string): string | null => {
    const start = text.indexOf(open);
    if (start === -1) return null;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === open) depth++;
      else if (ch === close) {
        depth--;
        if (depth === 0) return text.slice(start, i + 1);
      }
    }
    return null;
  };

  const arr = balanced("[", "]");
  const obj = balanced("{", "}");
  if (arr) candidates.push(arr);
  if (obj) candidates.push(obj);
  candidates.push(text);

  for (const c of candidates) {
    const trimmed = c.trim();
    if (!trimmed) continue;
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      // try the next candidate
    }
  }
  throw new ClaudeParseError(
    "Claude's response did not contain valid JSON. Try again, or simplify the prompt file for this feature.",
  );
}

/** Convenience: call Claude and parse its JSON answer in one step. */
export async function callClaudeJson<T = unknown>(
  opts: CallClaudeOptions,
): Promise<{ data: T; sources: { title: string; url: string }[]; text: string }> {
  const { text, sources } = await callClaude(opts);
  if (!text) {
    throw new ClaudeParseError("Claude returned an empty response. Please try again.");
  }
  return { data: extractJson<T>(text), sources, text };
}
