// Saves a finished game to the leaderboard.

/** Returns why it couldn't be saved, or null when it was. */
export async function saveInitials(gameId: string, initials: string): Promise<string | null> {
  try {
    const res = await fetch("/api/session/initials", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameId, initials }),
    });
    if (res.ok) return null;
    const data = await res.json();
    return data.error ?? "Failed to save";
  } catch {
    return "Network error";
  }
}
