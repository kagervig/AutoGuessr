"use client";
// Manages round state and guess submission for a daily challenge session.
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { GameMode } from "@/app/lib/constants";
import type { CardStats } from "@/app/lib/battle-stats";
import type { RARITIES } from "@/app/lib/constants";
import { MODE_CONFIG } from "@/app/lib/mode-config";
import type { DailyChallengeData, DailyChallengeRound } from "./useDailyChallengeLoader";

/** What the finished card says about its car. */
export interface CardVehicle {
  make: string;
  model: string;
  year: number;
  countryOfOrigin: string;
  rarity: (typeof RARITIES)[number];
  /** Missing or null for a car that has none. */
  stats?: CardStats | null;
}

export interface DailyChallengeReveal {
  correct: boolean;
  /** Null when the car has since been deleted. */
  vehicle: CardVehicle | null;
  correctLabel: string;
  guessedLabel: string;
  score: number;
  bonusesEarned: { type: string; points: number }[];
  isFinal: boolean;
  totalScore?: number;
  rank?: number;
  totalPlayers?: number;
  topPercent?: number;
}

interface PendingGuess {
  roundIndex: number;
  vehicleId?: string;
  gaveUp?: true;
  timeTakenMs: number;
}

interface Params {
  data: DailyChallengeData | null;
  currentIndex: number;
  setCurrentIndex: React.Dispatch<React.SetStateAction<number>>;
  /** The clock starts, and answers count, only once the round's photo is showing. */
  isPhotoVisible: boolean;
}

interface Result {
  roundState: "answering" | "revealed" | "complete";
  selectedChoiceId: string | null;
  isSubmitting: boolean;
  score: number;
  reveal: DailyChallengeReveal | null;
  hasSubmitError: boolean;
  round: DailyChallengeRound | null;
  roundStartRef: { current: number };
  handleAnswer: (vehicleId: string) => Promise<void>;
  handleGiveUp: () => Promise<void>;
  handleRetry: () => Promise<void>;
  handleNext: () => void;
}

export function useDailyChallengeSession({ data, currentIndex, setCurrentIndex, isPhotoVisible }: Params): Result {
  const [roundState, setRoundState] = useState<"answering" | "revealed" | "complete">("answering");
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [score, setScore] = useState(() => (data?.roundScores ?? []).reduce((sum, s) => sum + s, 0));
  const [reveal, setReveal] = useState<DailyChallengeReveal | null>(null);
  const [hasSubmitError, setHasSubmitError] = useState(false);
  const pendingGuessRef = useRef<PendingGuess | null>(null);
  const hasSubmittedRef = useRef(false);
  const roundStartRef = useRef<number>(0);

  const round = data?.rounds[currentIndex] ?? null;

  async function sendGuess(guess: PendingGuess) {
    if (!data || !round) return;
    pendingGuessRef.current = guess;
    setHasSubmitError(false);
    setIsSubmitting(true);

    const guessedLabel = round.distractors.find((d) => d.vehicleId === guess.vehicleId)?.label ?? "";

    let res: Response | null = null;
    try {
      res = await fetch("/api/daily-challenge/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: data.sessionId, ...guess }),
      });
    } catch {
      // Handled below with server errors: both leave the guess ready to retry.
    }

    if (!res?.ok) {
      setHasSubmitError(true);
      setIsSubmitting(false);
      return;
    }

    const json = await res.json() as {
      correct: boolean;
      correctVehicleId: string;
      vehicle: CardVehicle | null;
      score: number;
      bonusesEarned: { type: string; points: number }[];
      isFinal: boolean;
      totalScore?: number;
      rank?: number;
      totalPlayers?: number;
      topPercent?: number;
    };

    const correctLabel =
      round.distractors.find((d) => d.vehicleId === json.correctVehicleId)?.label ??
      json.correctVehicleId;

    setScore((s) => s + json.score);
    setReveal({
      correct: json.correct,
      vehicle: json.vehicle,
      correctLabel,
      guessedLabel,
      score: json.score,
      bonusesEarned: json.bonusesEarned,
      isFinal: json.isFinal,
      totalScore: json.totalScore,
      rank: json.rank,
      totalPlayers: json.totalPlayers,
      topPercent: json.topPercent,
    });
    setIsSubmitting(false);
    setRoundState("revealed");
  }

  // Advances to the next round, or transitions to the completion state if the current reveal is the final round.
  async function submitOnce(answer: { vehicleId: string } | { gaveUp: true }) {
    if (!data || !round || !isPhotoVisible || hasSubmittedRef.current || roundState !== "answering") return;
    hasSubmittedRef.current = true;
    if ("vehicleId" in answer) setSelectedChoiceId(answer.vehicleId);
    await sendGuess({
      ...answer,
      roundIndex: currentIndex,
      timeTakenMs: Date.now() - roundStartRef.current,
    });
  }

  async function handleAnswer(vehicleId: string) {
    await submitOnce({ vehicleId });
  }

  async function handleGiveUp() {
    await submitOnce({ gaveUp: true });
  }

  const handleTimeUp = useEffectEvent(() => submitOnce({ gaveUp: true }));

  useEffect(() => {
    if (!isPhotoVisible) return;
    roundStartRef.current = Date.now();
    const timeout = setTimeout(() => handleTimeUp(), MODE_CONFIG[GameMode.Daily].timeLimitMs);
    return () => clearTimeout(timeout);
  }, [currentIndex, isPhotoVisible]);

  async function handleRetry() {
    if (pendingGuessRef.current && hasSubmitError) await sendGuess(pendingGuessRef.current);
  }

  function handleNext() {
    if (!data) return;
    if (reveal?.isFinal) {
      setRoundState("complete");
      return;
    }
    hasSubmittedRef.current = false;
    setCurrentIndex((i) => i + 1);
    setRoundState("answering");
    setReveal(null);
    setSelectedChoiceId(null);
    setIsSubmitting(false);
  }

  return {
    roundState,
    selectedChoiceId,
    isSubmitting,
    score,
    reveal,
    hasSubmitError,
    round,
    roundStartRef,
    handleAnswer,
    handleGiveUp,
    handleRetry,
    handleNext,
  };
}
