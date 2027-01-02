"use client";
// Puts a signed-in player's score on the leaderboard under their own name.
import { useState } from "react";
import { Trophy } from "lucide-react";
import { saveInitials } from "./save-initials";

interface Props {
  gameId: string;
  username: string;
  onSubmitted: () => void;
}

export function NameEntry({ gameId, username, onSubmitted }: Props) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setIsSaving(true);
    const problem = await saveInitials(gameId, toInitials(username));
    if (!problem) return onSubmitted();
    setError(problem);
    setIsSaving(false);
  }

  return (
    <div className="px-6 py-5 border-t border-white/10 flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={isSaving}
        className="min-h-12 px-6 inline-flex items-center gap-2 bg-primary-strong text-white font-bold rounded-xl hover:brightness-110 transition-all disabled:opacity-40"
      >
        <Trophy className="w-5 h-5" /> Save to the leaderboard as {username}
      </button>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    </div>
  );
}

/** A score needs initials to be on the leaderboard, though a named player's are never shown. */
export function toInitials(username: string): string {
  return username.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) || "X";
}
