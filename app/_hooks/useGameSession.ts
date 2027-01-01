"use client";
// Manages all round-level state and handlers for an active game session.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { GameData } from "./useGameLoader";
import type { RevealInfo, PointsBreakdown } from "@/app/_components/RoundResult";
import { GameMode } from "@/app/lib/constants";
import { maxGameScore } from "@/app/lib/game";
import { endGame, getResultsPath, postGuess } from "@/app/lib/game-requests";
import { needsYear } from "@/app/lib/mode-config";
import { useImageFeedback } from "./useImageFeedback";
import type { CardVehicle } from "./useDailyChallengeSession";

interface VehicleInfo {
  make: string;
  model: string;
  year: number;
  countryOfOrigin?: string;
  rarity?: CardVehicle["rarity"];
}

interface PendingGuess {
  body: Record<string, unknown>;
  guessLabel: string;
  imageUrl: string;
}

interface CompletedRound {
  imageUrl: string;
  correctLabel: string;
  isCorrect: boolean;
}

interface Params {
  mode: string;
  username: string;
  gameData: GameData | null;
  currentIndex: number;
  setCurrentIndex: React.Dispatch<React.SetStateAction<number>>;
  handleTimeoutRef: { current: () => void };
  hasSubmittedRef: { current: boolean };
  roundStartRef: { current: number };
  currentRoundIdRef: { current: string };
  currentRoundImageUrlRef: { current: string };
  autoSubmitRef: { current: ReturnType<typeof setTimeout> | null };
  revealStepRef: { current: number };
  revealIntervalRef: { current: ReturnType<typeof setInterval> | null };
}

interface Result {
  roundState: "answering" | "revealed";
  selectedEasyId: string | null;
  isSubmitting: boolean;
  score: number;
  reveal: RevealInfo | null;
  completedRounds: CompletedRound[];
  hasSubmitError: boolean;
  isSessionLost: boolean;
  imageRating: "up" | "down" | null;
  imageReported: boolean;
  maxTotalScore: number;
  round: GameData["rounds"][number] | null;
  choices: { vehicleId: string; label: string }[];
  isLastRound: boolean;
  handleTimeout: () => Promise<void>;
  handleRetry: () => Promise<void>;
  handleEasyAnswer: (vehicleId: string) => Promise<void>;
  handleHardSubmit: (make: string, model: string, year: string) => Promise<void>;
  handleNext: () => Promise<void>;
  handleRateImage: (value: "up" | "down") => Promise<void>;
  handleReportImage: () => Promise<void>;
}

export function useGameSession({
  mode,
  username,
  gameData,
  currentIndex,
  setCurrentIndex,
  handleTimeoutRef,
  hasSubmittedRef,
  roundStartRef,
  currentRoundIdRef,
  currentRoundImageUrlRef,
  autoSubmitRef,
  revealStepRef,
  revealIntervalRef,
}: Params): Result {
  const router = useRouter();

  const [roundState, setRoundState] = useState<"answering" | "revealed">("answering");
  const [selectedEasyId, setSelectedEasyId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [score, setScore] = useState(0);
  const [reveal, setReveal] = useState<RevealInfo | null>(null);
  const [completedRounds, setCompletedRounds] = useState<CompletedRound[]>([]);
  const [hasSubmitError, setHasSubmitError] = useState(false);
  const [isSessionLost, setIsSessionLost] = useState(false);
  const pendingGuessRef = useRef<PendingGuess | null>(null);

  const round = gameData?.rounds[currentIndex] ?? null;
  const choices = round ? (gameData?.easyChoices?.[round.roundId] ?? []) : [];
  const { imageRating, imageReported, handleRateImage, handleReportImage } = useImageFeedback(round?.imageId ?? null);
  const isStreakOver = mode === GameMode.HigherLower && reveal?.isCorrect === false;
  const isLastRound = gameData ? isStreakOver || currentIndex === gameData.rounds.length - 1 : false;
  const maxTotalScore = gameData ? maxGameScore(mode as GameMode, gameData.rounds.length) : 0;

  function resolveAndReveal({
    imageUrl,
    makeCorrect,
    modelCorrect,
    guessLabel,
    pointsEarned,
    vehicle,
    comparisonVehicle,
    breakdown,
  }: {
    imageUrl: string;
    makeCorrect: boolean;
    modelCorrect: boolean;
    guessLabel: string;
    pointsEarned: number;
    vehicle?: VehicleInfo;
    comparisonVehicle?: VehicleInfo;
    breakdown?: PointsBreakdown;
  }) {
    if (autoSubmitRef.current !== null) {
      clearTimeout(autoSubmitRef.current);
      autoSubmitRef.current = null;
    }
    if (revealIntervalRef.current !== null) {
      clearInterval(revealIntervalRef.current);
      revealIntervalRef.current = null;
    }

    const make = vehicle?.make ?? "";
    const model = vehicle?.model ?? "";
    const year = vehicle?.year ?? 0;
    const labelWithYear = `${year} ${make} ${model}`.trim();
    let correctLabel = needsYear(mode) ? labelWithYear : `${make} ${model}`.trim();
    if (comparisonVehicle) {
      correctLabel = `${labelWithYear} is older than ${comparisonVehicle.year} ${comparisonVehicle.make} ${comparisonVehicle.model}`;
    }

    setIsSubmitting(false);
    setScore((s) => s + pointsEarned);
    setReveal({
      correctLabel,
      guessLabel,
      isCorrect: makeCorrect && modelCorrect,
      pointsEarned,
      breakdown,
      // Only a reply that says enough about the car can fill in a card
      vehicle: vehicle?.countryOfOrigin && vehicle.rarity ? (vehicle as CardVehicle) : undefined,
    });
    setCompletedRounds((prev) => [
      ...prev,
      { imageUrl, correctLabel, isCorrect: makeCorrect && modelCorrect },
    ]);
    setRoundState("revealed");
  }

  async function submitGuess(body: Record<string, unknown>, guessLabel: string, imageUrl: string) {
    pendingGuessRef.current = { body, guessLabel, imageUrl };
    setHasSubmitError(false);
    setIsSubmitting(true);

    const res = await postGuess(body);
    if (res?.status === 401) {
      setIsSessionLost(true);
      return;
    }
    if (!res?.ok) {
      setHasSubmitError(true);
      setIsSubmitting(false);
      return;
    }
    const data = await res.json();
    resolveAndReveal({
      imageUrl,
      makeCorrect: data.makeMatch,
      modelCorrect: data.modelMatch,
      guessLabel,
      pointsEarned: data.pointsEarned,
      vehicle: data.vehicle,
      comparisonVehicle: data.comparisonVehicle,
      breakdown: {
        makePoints: data.makePoints,
        modelPoints: data.modelPoints,
        yearBonus: data.yearBonus,
        yearDelta: data.yearDelta,
        timeBonus: data.timeBonus,
        modeMultiplier: data.modeMultiplier,
        proBonus: data.proBonus,
        dailyDiscoveryBonus: data.dailyDiscoveryBonus ?? 0,
      },
    });
  }

  async function handleTimeout() {
    if (roundState !== "answering" || hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    await submitGuess(
      {
        roundId: currentRoundIdRef.current,
        rawInput: "",
        timeTakenMs: Date.now() - roundStartRef.current,
      },
      "",
      currentRoundImageUrlRef.current,
    );
  }

  async function handleRetry() {
    if (!hasSubmitError || !pendingGuessRef.current) return;
    const { body, guessLabel, imageUrl } = pendingGuessRef.current;
    await submitGuess(body, guessLabel, imageUrl);
  }

  // Keep handleTimeoutRef in sync with the latest handleTimeout so useRoundTimer
  // can schedule it without taking a dependency on roundState (which would restart
  // the timer on every state change mid-round).
  useEffect(() => {
    handleTimeoutRef.current = handleTimeout;
  });

  async function handleEasyAnswer(vehicleId: string) {
    if (roundState === "revealed" || hasSubmittedRef.current) return;
    if (!round) return;
    hasSubmittedRef.current = true;
    setSelectedEasyId(vehicleId);
    const elapsedMs = Date.now() - roundStartRef.current;
    const guessLabel = choices.find((c) => c.vehicleId === vehicleId)?.label ?? "";
    await submitGuess(
      { roundId: round.roundId, rawInput: guessLabel, guessedVehicleId: vehicleId, timeTakenMs: elapsedMs },
      guessLabel,
      round.imageUrl,
    );
  }

  async function handleHardSubmit(make: string, model: string, year: string) {
    if (roundState === "revealed" || hasSubmittedRef.current) return;
    if (!round) return;
    hasSubmittedRef.current = true;
    const elapsedMs = Date.now() - roundStartRef.current;
    const guessLabel = `${year} ${make} ${model}`.trim();
    await submitGuess(
      {
        roundId: round.roundId,
        rawInput: guessLabel,
        guessedMake: make,
        guessedModel: model,
        guessedYear: parseInt(year) || undefined,
        timeTakenMs: elapsedMs,
        revealStep: mode === GameMode.Hardcore ? revealStepRef.current : undefined,
      },
      guessLabel,
      round.imageUrl,
    );
  }

  async function handleNext() {
    if (isLastRound) {
      if (await endGame(gameData!.gameId)) {
        router.push(getResultsPath(gameData!.gameId, mode, username));
      } else {
        setIsSessionLost(true);
      }
      return;
    }
    setCurrentIndex((i) => i + 1);
    setRoundState("answering");
    setReveal(null);
    setSelectedEasyId(null);
    setIsSubmitting(false);
  }

  return {
    roundState,
    selectedEasyId,
    isSubmitting,
    score,
    reveal,
    completedRounds,
    hasSubmitError,
    isSessionLost,
    imageRating,
    imageReported,
    maxTotalScore,
    round,
    choices,
    isLastRound,
    handleTimeout,
    handleRetry,
    handleEasyAnswer,
    handleHardSubmit,
    handleNext,
    handleRateImage,
    handleReportImage,
  };
}
