"use client";
// Manages the per-round countdown timer, auto-submit timeout, and Hardcore reveal steps.
import { useEffect, useRef, useState } from "react";
import { getRevealTiming, getRevealVariant } from "@/app/lib/hardcore-reveal";
import { MODE_CONFIG } from "@/app/lib/mode-config";
import type { GameData } from "./useGameLoader";
import { GameMode } from "@/app/lib/constants";

interface Params {
  mode: string;
  gameData: GameData | null;
  currentIndex: number;
  introVisible: boolean;
  onTimeout: { current: () => void };
}

interface Result {
  revealStep: number;
  timeLimitMs: number | null;
  hasSubmittedRef: { current: boolean };
  roundStartRef: { current: number };
  currentRoundIdRef: { current: string };
  currentRoundImageUrlRef: { current: string };
  autoSubmitRef: { current: ReturnType<typeof setTimeout> | null };
  revealStepRef: { current: number };
  revealIntervalRef: { current: ReturnType<typeof setInterval> | null };
}

export function useRoundTimer({
  mode,
  gameData,
  currentIndex,
  introVisible,
  onTimeout,
}: Params): Result {
  const [revealStep, setRevealStep] = useState(1);

  const timeLimitMs = gameData?.timeLimitMs ?? MODE_CONFIG[mode as GameMode].timeLimitMs;

  const autoSubmitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundStartRef = useRef<number>(0);
  const currentRoundIdRef = useRef<string>("");
  const currentRoundImageUrlRef = useRef<string>("");
  // Synchronously set to true the moment any submission begins so that
  // concurrent handlers (timer vs. user click) cannot both proceed.
  const hasSubmittedRef = useRef(false);
  const revealStepRef = useRef(1);
  const revealIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (introVisible) return;

    hasSubmittedRef.current = false;
    roundStartRef.current = Date.now();
    if (gameData) {
      const currentRound = gameData.rounds[currentIndex];
      if (!currentRound) {
        console.error("[useRoundTimer] currentIndex out of bounds:", currentIndex, { total: gameData.rounds.length });
        return;
      }
      currentRoundIdRef.current = currentRound.roundId;
      currentRoundImageUrlRef.current = currentRound.imageUrl;
      if (timeLimitMs) {
        autoSubmitRef.current = setTimeout(() => onTimeout.current(), timeLimitMs);
      }
    }

    if (mode === GameMode.Hardcore && gameData) {
      const { sequenceNumber } = gameData.rounds[currentIndex];
      const { stepSeconds, stepCount } = getRevealTiming(getRevealVariant(gameData.gameId, sequenceNumber));
      revealStepRef.current = 1;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the reveal restarts with the round's clock
      setRevealStep(1);
      revealIntervalRef.current = setInterval(() => {
        revealStepRef.current = Math.min(revealStepRef.current + 1, stepCount);
        setRevealStep(revealStepRef.current);
      }, stepSeconds * 1000);
    }

    return () => {
      if (autoSubmitRef.current !== null) clearTimeout(autoSubmitRef.current);
      if (revealIntervalRef.current !== null)
        clearInterval(revealIntervalRef.current);
    };
  }, [currentIndex, mode, gameData, introVisible]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    revealStep,
    timeLimitMs,
    hasSubmittedRef,
    roundStartRef,
    currentRoundIdRef,
    currentRoundImageUrlRef,
    autoSubmitRef,
    revealStepRef,
    revealIntervalRef,
  };
}
