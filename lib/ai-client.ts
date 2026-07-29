"use client";
/**
 * Thin browser-side fetch wrapper for the /api routes.
 *
 * The API key never appears here — the browser only ever talks to our own
 * Next.js route handlers, which hold the key server-side.
 */

export class AiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AiRequestError";
  }
}

export async function postJson<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AiRequestError("Could not reach the server. Check your connection and try again.", 0);
  }

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    /* non-JSON response */
  }

  if (!res.ok) {
    const message =
      (payload as { error?: string } | null)?.error ??
      `Request failed (${res.status}). Please try again.`;
    throw new AiRequestError(message, res.status);
  }
  return payload as T;
}
