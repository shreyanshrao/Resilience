"use client";
/**
 * The single UI pattern that replaced every "Copy Prompt" button.
 *
 *   User clicks an action verb  ->  fetch("/api/…")  ->  Claude  ->  UI update
 *
 * <AiActionButton> owns the loading state; <AiError> renders a failure inline
 * (including the "add your ANTHROPIC_API_KEY" hint) instead of letting the
 * page break; <SourceList> shows the live sources Claude consulted.
 */
import React from "react";
import type { Citation } from "@/lib/types";

export function AiActionButton({
  label,
  loadingLabel,
  loading,
  disabled,
  onClick,
  variant = "primary",
  small = false,
}: {
  label: string;
  loadingLabel?: string;
  loading: boolean;
  disabled?: boolean;
  onClick: () => void;
  variant?: "primary" | "ghost" | "plain";
  small?: boolean;
}) {
  const cls = ["btn", variant === "primary" ? "primary" : variant === "ghost" ? "ghost" : "", small ? "sm" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <button className={cls} onClick={onClick} disabled={loading || disabled}>
      {loading ? <Spinner /> : null}
      {loading ? (loadingLabel ?? "Working…") : label}
    </button>
  );
}

export function Spinner() {
  return <span className="rb-spinner" aria-hidden="true" />;
}

export function AiError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="rb-ai-error" role="alert">
      <b>Could not complete that.</b> {message}
    </div>
  );
}

export function AiWorkingNote({ loading, text }: { loading: boolean; text?: string }) {
  if (!loading) return null;
  return (
    <p className="disabled-note" style={{ marginTop: 10 }}>
      {text ?? "Claude is researching current market conditions — this usually takes 20-60 seconds."}
    </p>
  );
}

export function SourceList({ citations }: { citations?: Citation[] | null }) {
  if (!citations || !citations.length) return null;
  return (
    <div className="rb-sources">
      <div className="rb-sources-label">Sources consulted</div>
      <ul>
        {citations.map((c, i) => (
          <li key={`${c.url}-${i}`}>
            <a href={c.url} target="_blank" rel="noopener noreferrer">
              {c.title || c.url}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
