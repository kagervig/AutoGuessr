"use client";
// Runs a Time Attack game: one clock for the whole game, and answers checked in the background.
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { GameMode } from "@/app/lib/constants";
import { endGame, getResultsPath, postGuess } from "@/app/lib/game-requests";
import { MODE_CONFIG, TIME_ATTACK } from "@/app/lib/mode-config";
import { cancelImageLoad, preloadRoundImage } from "@/app/lib/round-image";
import type { GameData } from "./useGameLoader";

interface Params {
  gameData: GameData | null;
  username: string;
  /** The clock starts when this becomes true. */
  isStarted: boolean;
}

interface Answer {
  sequenceNumber: number;
  body: Record<string, unknown>;
}

interface CheckedAnswer {
  sequenceNumber: number;
  isCorrect: boolean;
  correctLabel: string;
}

export function useTimeAttack({ gameData, username, isStarted }: Params) {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [lastChecked, setLastChecked] = useState<CheckedAnswer | null>(null);
  const [phase, setPhase] = useState<"playing" | "finishing" | "failed">("playing");
  const [isSessionLost, setIsSessionLost] = useState(false);

  const clockStartRef = useRef(0);
  const carShownAtRef = useRef(0);
  const isOverRef = useRef(false);
  const pendingRef = useRef<Promise<void>[]>([]);
  const failedRef = useRef<Answer[]>([]);
  const preloadsRef = useRef(new Map<string, HTMLImageElement>());

  const timeLimitMs = gameData?.timeLimitMs ?? MODE_CONFIG[GameMode.TimeAttack].timeLimitMs;
  const rounds = gameData?.rounds;
  const round = rounds?.[currentIndex] ?? null;

  async function checkAnswer(answer: Answer) {
    const res = await postGuess(answer.body);
    if (res?.status === 401) {
      setIsSessionLost(true);
      return;
    }
    if (!res?.ok) {
      failedRef.current.push(answer);
      return;
    }
    const data = await res.json();
    const checked = {
      sequenceNumber: answer.sequenceNumber,
      isCorrect: data.makeMatch && data.modelMatch,
      correctLabel: `${data.vehicle.make} ${data.vehicle.model}`,
    };
    setScore((s) => s + data.pointsEarned);
    // Replies can arrive out of order
    setLastChecked((last) => (last && last.sequenceNumber > checked.sequenceNumber ? last : checked));
  }

  async function finish() {
    if (!gameData) return;
    isOverRef.current = true;
    setPhase("finishing");
    await Promise.all(pendingRef.current);
    if (failedRef.current.length > 0) {
      setPhase("failed");
      return;
    }
    if (await endGame(gameData.gameId)) {
      router.push(getResultsPath(gameData.gameId, GameMode.TimeAttack, username));
    } else {
      setIsSessionLost(true);
    }
  }

  const handleTimeUp = useEffectEvent(() => {
    if (!isOverRef.current) void finish();
  });

  useEffect(() => {
    if (!isStarted || !gameData) return;
    clockStartRef.current = Date.now();
    carShownAtRef.current = Date.now();
    const timer = setTimeout(() => handleTimeUp(), timeLimitMs);
    return () => clearTimeout(timer);
  }, [isStarted, gameData, timeLimitMs]);

  useEffect(() => {
    const upcoming = rounds?.slice(currentIndex + 1, currentIndex + 1 + TIME_ATTACK.preloadCount) ?? [];
    for (const { imageUrl } of upcoming) {
      if (!preloadsRef.current.has(imageUrl)) preloadsRef.current.set(imageUrl, preloadRoundImage(imageUrl));
    }
  }, [rounds, currentIndex]);

  useEffect(() => {
    const preloads = preloadsRef.current;
    return () => {
      preloads.forEach(cancelImageLoad);
      preloads.clear();
    };
  }, []);

  function handleAnswer(vehicleId: string, label: string) {
    if (!rounds || !round || isOverRef.current) return;
    const now = Date.now();
    const timeTakenMs = now - carShownAtRef.current;
    if (timeTakenMs < TIME_ATTACK.minAnswerMs) return;
    carShownAtRef.current = now;
    pendingRef.current.push(
      checkAnswer({
        sequenceNumber: round.sequenceNumber,
        body: { roundId: round.roundId, rawInput: label, guessedVehicleId: vehicleId, timeTakenMs },
      }),
    );
    if (currentIndex === rounds.length - 1) {
      void finish();
      return;
    }
    setCurrentIndex(currentIndex + 1);
  }

  function handleRetry() {
    pendingRef.current = failedRef.current.splice(0).map(checkAnswer);
    void finish();
  }

  return {
    round,
    currentIndex,
    score,
    lastChecked,
    phase,
    isSessionLost,
    timeLimitMs,
    clockStartRef,
    handleAnswer,
    handleRetry,
  };
}
