// Requests the browser makes while a game is being played.

// A single retry absorbs transient network blips (mobile handoff, Wi-Fi reconnect).
async function fetchWithRetry(
  input: string,
  init: RequestInit,
): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (err) {
    if (!(err instanceof TypeError)) throw err;
    console.error("[fetchWithRetry] First attempt failed, retrying once:", err);
    return await fetch(input, init);
  }
}

/** Resolves to null when the request never got through. */
export async function postGuess(body: Record<string, unknown>): Promise<Response | null> {
  try {
    return await fetchWithRetry("/api/guess", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (err) {
    console.error("[GameScreen] Guess submission failed:", err);
    return null;
  }
}

/** Saves the final score. Resolves to false when the player's session is gone. */
export async function endGame(gameId: string): Promise<boolean> {
  try {
    const res = await fetch("/api/session/end", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameId }),
    });
    if (res.status === 401) return false;
    if (!res.ok) {
      console.error("[GameScreen] Failed to end session:", res.status);
    }
  } catch (err) {
    // A network failure here should not strand the user — navigate to results anyway.
    console.error("[GameScreen] Failed to end session:", err);
  }
  return true;
}

export function getResultsPath(gameId: string, mode: string, username: string): string {
  return `/results?${new URLSearchParams({ gameId, mode, ...(username ? { username } : {}) })}`;
}
