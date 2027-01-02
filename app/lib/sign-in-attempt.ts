// The cookie that remembers a sign-in while the player is away at Google.
import type { SignInAttempt } from "./google";

export const ATTEMPT_COOKIE = "ag_sign_in";
export const ATTEMPT_SECONDS = 10 * 60;

export interface SavedAttempt extends SignInAttempt {
  /** The page to go back to. */
  returnTo: string;
}

export function writeAttempt(attempt: SavedAttempt): string {
  return Buffer.from(JSON.stringify(attempt)).toString("base64url");
}

/** Null when the cookie is missing or isn't one of ours. */
export function readAttempt(value: string | undefined): SavedAttempt | null {
  if (!value) return null;
  try {
    const saved: unknown = JSON.parse(Buffer.from(value, "base64url").toString());
    return isAttempt(saved) ? saved : null;
  } catch {
    return null;
  }
}

function isAttempt(value: unknown): value is SavedAttempt {
  if (typeof value !== "object" || value === null) return false;
  const attempt = value as Record<string, unknown>;
  return ["state", "nonce", "codeVerifier", "returnTo"].every((key) => typeof attempt[key] === "string");
}
