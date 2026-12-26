"use client";
// Fetches game data and feature flags for a game session.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { GameMode } from "@/app/lib/constants";
import type { PairCar } from "@/app/_components/GameScreen/PairPicker";
import type { Reveal } from "@/app/lib/reveal-types";
import { cancelImageLoad, preloadRoundImage } from "@/app/lib/round-image";

interface RoundData {
  roundId: string;
  sequenceNumber: number;
  imageId: string;
  imageUrl: string;
  /** Higher or Lower only: the two cars to compare, in display order. */
  pair?: PairCar[];
  /** Hardcore only: how the photo is hidden. */
  reveal?: Reveal;
}

interface Choice {
  vehicleId: string;
  label: string;
}

export interface GameData {
  gameId: string;
  rounds: RoundData[];
  easyChoices?: Record<string, Choice[]>;
  makes?: string[];
  timeLimitMs?: number;
}

interface Params {
  mode: string;
  username: string;
  filter: string;
  cfToken?: string;
  playerId?: string | null;
}

interface Result {
  gameData: GameData | null;
  loading: boolean;
  error: string | null;
  mediumYearGuessing: boolean;
  retrying: boolean;
}

export function useGameLoader({ mode, username, filter, cfToken, playerId }: Params): Result {
  const router = useRouter();
  const [gameData, setGameData] = useState<GameData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mediumYearGuessing, setMediumYearGuessing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const preloadRefs = useRef<HTMLImageElement[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    // A bot-check token works only once, so a second request needs a fresh one from the player.
    const canAutoRetry = attempt === 0 && !cfToken;
    const params = new URLSearchParams({ mode });
    if (username) params.set("username", username);
    if (filter) params.set("filter", filter);
    if (cfToken) params.set("cf_token", cfToken);
    if (playerId) params.set("playerId", playerId);

    Promise.all([
      fetch(`/api/game?${params.toString()}`, { signal: controller.signal }).then((r) =>
        r.json(),
      ),
      fetch("/api/flags", { signal: controller.signal }).then((r) => r.json()),
    ])
      .then(([game, flags]) => {
        if (game.error) {
          if (
            typeof game.error === "string" &&
            game.error.toLowerCase().includes("not enough")
          ) {
            router.replace(`/?${new URLSearchParams({ filterError: game.error, mode, filter })}`);
          } else if (canAutoRetry) {
            setRetrying(true);
            setAttempt(1);
          } else {
            setRetrying(false);
            setError(game.error);
            setLoading(false);
          }
        } else {
          const crossOrigin = mode === GameMode.Hardcore ? "anonymous" : undefined;
          const firstUrl = game.rounds[0]?.imageUrl;

          const reveal = () => {
            if (cancelled) return;
            setRetrying(false);
            setGameData(game);
            setMediumYearGuessing(flags?.medium_year_guessing === true);
            setLoading(false);

            // These modes load their own images a few at a time, because most rounds are never reached
            if (mode === GameMode.HigherLower || mode === GameMode.TimeAttack) return;

            // Kick off background preloads for rounds 2–N so images are cached by the time the player advances.
            for (const round of game.rounds.slice(1)) {
              if (cancelled) break;
              preloadRefs.current.push(preloadRoundImage(round.imageUrl, undefined, crossOrigin));
            }
          };

          if (!firstUrl) {
            reveal();
            return;
          }

          preloadRefs.current.push(preloadRoundImage(firstUrl, reveal, crossOrigin));
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          console.error("[GameScreen] Failed to load game:", err);
          if (canAutoRetry) {
            setRetrying(true);
            setAttempt(1);
          } else {
            setRetrying(false);
            setError("Failed to load game. Please try again.");
            setLoading(false);
          }
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      preloadRefs.current.forEach(cancelImageLoad);
      preloadRefs.current = [];
    };
    // NOTE: cfToken intentionally omitted — adding it would re-fetch and restart the game
    // after Turnstile verification. It is only needed on the initial load.
  }, [mode, username, filter, router, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  return { gameData, loading, error, mediumYearGuessing, retrying };
}
