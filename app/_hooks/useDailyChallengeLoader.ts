"use client";
// Fetches and bootstraps a daily challenge game session.
import { useEffect, useState } from "react";
import { useGameStart } from "@/app/components/GameStart/GameStartProvider";
import { preloadRoundImage } from "@/app/lib/round-image";

export interface DailyChallengeRound {
  roundIndex: number;
  imageId: string;
  imageUrl: string;
  distractors: { vehicleId: string; label: string }[];
  bonusFlags: { isHardcore: boolean; isCotd: boolean; isRareFind: boolean };
}

export interface DailyChallengeData {
  sessionId: string;
  date: string;
  // One score per round already answered; longer than zero when resuming an unfinished session.
  roundScores: number[];
  rounds: DailyChallengeRound[];
}

interface Params {
  date?: string;
  playerId?: string | null;
}

interface Result {
  data: DailyChallengeData | null;
  loading: boolean;
  error: string | null;
  // Set when the player has already finished this challenge.
  existingSessionId: string | null;
}

// Fetches the daily challenge session (round images, distractor choices, bonus flags) and preloads subsequent round images in the background.
export function useDailyChallengeLoader({ date, playerId }: Params): Result {
  const [data, setData] = useState<DailyChallengeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [existingSessionId, setExistingSessionId] = useState<string | null>(null);

  const { finish, cancel } = useGameStart();

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (date) params.set("date", date);
    if (playerId) params.set("playerId", playerId);
    const query = params.toString();

    fetch(`/api/daily-challenge/session${query ? `?${query}` : ""}`, {
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then(async (json: DailyChallengeData & { error?: string; existingSessionId?: string }) => {
        if (json.error) {
          cancel();
          setError(json.error);
          setExistingSessionId(json.existingSessionId ?? null);
        } else {
          await finish();
          if (controller.signal.aborted) return;
          setData(json);
          json.rounds.slice(json.roundScores.length + 1).forEach((round) => preloadRoundImage(round.imageUrl));
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name !== "AbortError") {
          cancel();
          setError("Failed to load daily challenge. Please try again.");
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [date, playerId, finish, cancel]);

  return { data, loading, error, existingSessionId };
}
