"use client";
// Survival mode game screen — rounds continue until the player runs out of pit stops.
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { GameMode } from "@/app/lib/constants";
import { TIME_LIMITS } from "@/app/lib/game";
import { RoundResult, type RevealInfo } from "./RoundResult";
import { GameHeader } from "./GameScreen/GameHeader";
import { RoundImage } from "./GameScreen/RoundImage";
import { AnswerSection } from "./GameScreen/AnswerSection";
import { ScoreSidebar } from "./GameScreen/ScoreSidebar";

interface SurvivalRound {
  roundId: string;
  sequenceNumber: number;
  imageId: string;
  imageUrl: string;
}

interface Choice {
  vehicleId: string;
  label: string;
}

interface Props {
  username: string;
  cfToken?: string;
}

export default function SurvivalScreen({ username, cfToken }: Props) {
  const router = useRouter();

  const [gameId, setGameId] = useState<string | null>(null);
  const [rounds, setRounds] = useState<SurvivalRound[]>([]);
  const [easyChoices, setEasyChoices] = useState<Record<string, Choice[]>>({});
  const [currentIndex, setCurrentIndex] = useState(0);

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(1);
  const [multiplier, setMultiplier] = useState(1.0);
  const [isGameOver, setIsGameOver] = useState(false);

  const [roundState, setRoundState] = useState<"answering" | "revealed">("answering");
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reveal, setReveal] = useState<RevealInfo | null>(null);

  const [loading, setLoading] = useState(true);
  const [isLoadingNext, setIsLoadingNext] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [imageRating, setImageRating] = useState<"up" | "down" | null>(null);
  const [imageReported, setImageReported] = useState(false);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMITS[GameMode.Survival] / 1000);

  const hasSubmittedRef = useRef(false);
  const roundStartRef = useRef(0);
  const autoSubmitRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Resolved value is the next round data, or null if prefetch failed.
  const prefetchRef = useRef<Promise<{ round: SurvivalRound; choices: Record<string, Choice[]> } | null>>(
    Promise.resolve(null),
  );

  // Keep handleTimeout accessible without stale closure in the auto-submit timer.
  const handleTimeoutRef = useRef<() => Promise<void>>(async () => {});

  // Fetch the initial two rounds from /api/game.
  useEffect(() => {
    const seenVehicleIds: string[] = JSON.parse(
      typeof window !== "undefined"
        ? (localStorage.getItem("survival_seen_vehicles") ?? "[]")
        : "[]"
    );

    const params = new URLSearchParams({ mode: GameMode.Survival });
    if (username) params.set("username", username);
    if (cfToken) params.set("cf_token", cfToken);
    if (seenVehicleIds.length > 0) params.set("excludeVehicleIds", seenVehicleIds.join(","));

    fetch(`/api/game?${params.toString()}`)
      .then((r) => r.json())
      .then((game) => {
        if (game.error) {
          setError(game.error);
          setLoading(false);
          return;
        }
        setGameId(game.gameId);
        setRounds(game.rounds ?? []);
        setEasyChoices(game.easyChoices ?? {});
        setLoading(false);
        roundStartRef.current = Date.now();
        hasSubmittedRef.current = false;
      })
      .catch(() => {
        setError("Failed to start survival game. Please try again.");
        setLoading(false);
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Prefetch the next round from the server as soon as each round is displayed,
  // and prime the browser cache so the image is ready when the user advances.
  useEffect(() => {
    if (!gameId) return;
    prefetchRef.current = fetch(`/api/survival/next?gameId=${gameId}`)
      .then(async (r) => {
        if (!r.ok) return null;
        const data = await r.json();
        const round: SurvivalRound = {
          roundId: data.roundId,
          sequenceNumber: data.sequenceNumber,
          imageId: data.imageId,
          imageUrl: data.imageUrl,
        };
        const preloadImg = new window.Image();
        preloadImg.src = data.imageUrl;
        return { round, choices: data.easyChoices as Record<string, Choice[]> };
      })
      .catch(() => null);
  }, [gameId, currentIndex]);

  // Set up the per-round countdown timer and auto-submit.
  useEffect(() => {
    if (loading || !rounds[currentIndex]) return;
    hasSubmittedRef.current = false;
    roundStartRef.current = Date.now();
    if (autoSubmitRef.current !== null) clearTimeout(autoSubmitRef.current);
    autoSubmitRef.current = setTimeout(
      () => void handleTimeoutRef.current(),
      TIME_LIMITS[GameMode.Survival],
    );
    return () => {
      if (autoSubmitRef.current !== null) clearTimeout(autoSubmitRef.current);
    };
  }, [currentIndex, loading, rounds]);

  // Drive the visible countdown bar by computing elapsed time inside the interval callback.
  useEffect(() => {
    if (loading || roundState !== "answering") return;
    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = (Date.now() - startTime) / 1000;
      setTimeLeft(Math.max(0, TIME_LIMITS[GameMode.Survival] / 1000 - elapsed));
    }, 100);
    return () => clearInterval(interval);
  }, [currentIndex, loading, roundState]);

  const round = rounds[currentIndex] ?? null;
  const choices = round ? (easyChoices[round.roundId] ?? []) : [];
  const currentRound = currentIndex + 1;

  async function handleEasyAnswer(vehicleId: string) {
    if (roundState === "revealed" || hasSubmittedRef.current || !round) return;
    hasSubmittedRef.current = true;
    if (autoSubmitRef.current !== null) clearTimeout(autoSubmitRef.current);

    setSelectedChoice(vehicleId);
    setIsSubmitting(true);

    const elapsedMs = Date.now() - roundStartRef.current;
    const guessLabel = choices.find((c) => c.vehicleId === vehicleId)?.label ?? "";

    try {
      const res = await fetch("/api/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roundId: round.roundId,
          rawInput: guessLabel,
          guessedVehicleId: vehicleId,
          timeTakenMs: elapsedMs,
        }),
      });

      if (res.status === 401) {
        router.push("/");
        return;
      }

      const data = await res.json();
      const totalPointsEarned = (data.pointsEarned ?? 0);
      const newScore = score + totalPointsEarned;
      setScore(newScore);
      setLives(data.livesRemaining ?? lives);
      setMultiplier(data.survivalMultiplier ?? multiplier);
      setIsGameOver(data.gameOver ?? false);
      setReveal({
        correctLabel: `${data.vehicle?.make ?? ""} ${data.vehicle?.model ?? ""}`.trim(),
        guessLabel,
        isCorrect: !!(data.makeMatch && data.modelMatch),
        pointsEarned: totalPointsEarned,
        breakdown: data.makePoints !== undefined
          ? {
              makePoints: data.makePoints,
              modelPoints: data.modelPoints,
              yearBonus: data.yearBonus ?? null,
              timeBonus: data.timeBonus ?? 0,
              modeMultiplier: data.modeMultiplier ?? 1.0,
              proBonus: (data.proBonus ?? 0) + (data.rareFindBonus ?? 0),
              dailyDiscoveryBonus: data.dailyDiscoveryBonus ?? 0,
            }
          : undefined,
      });
      setIsSubmitting(false);
      setRoundState("revealed");
    } catch {
      setIsSubmitting(false);
    }
  }

  async function handleTimeout() {
    if (roundState !== "answering" || hasSubmittedRef.current || !round) return;
    hasSubmittedRef.current = true;
    if (autoSubmitRef.current !== null) clearTimeout(autoSubmitRef.current);

    const elapsedMs = Date.now() - roundStartRef.current;
    try {
      const res = await fetch("/api/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roundId: round.roundId, rawInput: "", timeTakenMs: elapsedMs }),
      });
      const data = await res.json();
      setLives(data.livesRemaining ?? 0);
      setIsGameOver(data.gameOver ?? true);
    } catch {
      // Timeout is best-effort; treat as game over on network failure.
      setLives(0);
      setIsGameOver(true);
    }
    setReveal({ correctLabel: "", guessLabel: "", isCorrect: false, pointsEarned: 0 });
    setIsSubmitting(false);
    setRoundState("revealed");
  }

  // Keep the timeout ref current so the timer closure always calls the latest version.
  useEffect(() => {
    handleTimeoutRef.current = handleTimeout;
  });

  const handleNext = useCallback(async () => {
    if (isGameOver) {
      const params = new URLSearchParams({ gameId: gameId!, mode: GameMode.Survival });
      if (username) params.set("username", username);
      router.push(`/results?${params.toString()}`);
      return;
    }

    setIsLoadingNext(true);
    const prefetched = await prefetchRef.current;
    if (prefetched) {
      setRounds((prev) => [...prev, prefetched.round]);
      setEasyChoices((prev) => ({ ...prev, ...prefetched.choices }));
    }
    setIsLoadingNext(false);

    setCurrentIndex((i) => i + 1);
    setRoundState("answering");
    setReveal(null);
    setSelectedChoice(null);
    setIsSubmitting(false);
    setImageRating(null);
    setImageReported(false);
  }, [isGameOver, gameId, username, router]);

  async function handleRateImage(value: "up" | "down") {
    const next = imageRating === value ? null : value;
    setImageRating(next);
    if (!next || !round) return;
    await fetch(`/api/image/${round.imageId}/rate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: next === "up" ? 1 : -1 }),
    });
  }

  async function handleReportImage() {
    if (imageReported || !round) return;
    setImageReported(true);
    await fetch(`/api/image/${round.imageId}/report`, { method: "POST" });
  }

  const maxTime = TIME_LIMITS[GameMode.Survival] / 1000;
  const timerPct = roundState === "answering" ? (timeLeft / maxTime) * 100 : 0;
  const timerColor = timerPct > 60 ? "bg-green-500" : timerPct > 30 ? "bg-yellow-500" : "bg-red-500";

  // For the tachometer: use an asymptotic ceiling so the needle always moves upward.
  const tachoMax = score + 3000;

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-12 h-12 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4">
        <p className="text-center text-red-400">{error}</p>
        <button
          onClick={() => router.push("/")}
          className="flex items-center gap-2 glass-panel rounded-xl px-6 py-3 text-sm font-bold text-white hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Garage
        </button>
      </main>
    );
  }

  if (!round) return null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <GameHeader
        modeLabel="Survival"
        username={username}
        currentIndex={currentIndex}
        onBack={() => router.push("/")}
        survivalLives={lives}
      />

      <div className="flex-1 max-w-7xl mx-auto w-full px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start relative">
        {isLoadingNext && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70 rounded-3xl">
            <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        )}
        <div className="space-y-4">
          <RoundImage
            imageUrl={round.imageUrl}
            currentIndex={currentIndex}
            isHardcore={false}
            roundState={roundState}
            visiblePanels={Array(9).fill(false)}
          />

          {/* Countdown bar */}
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-100 ease-linear ${timerColor}`}
              style={{ width: `${timerPct}%` }}
            />
          </div>

          <AnswerSection
            mode={GameMode.Survival}
            currentIndex={currentIndex}
            roundState={roundState}
            choices={choices}
            selectedEasyId={selectedChoice}
            isSubmitting={isSubmitting}
            makes={[]}
            mediumYearGuessing={false}
            onEasyAnswer={handleEasyAnswer}
            onMediumSubmit={() => {}}
            onHardSubmit={() => {}}
            onGiveUp={() => void handleTimeout()}
          />
        </div>

        <ScoreSidebar
          mode={GameMode.Survival}
          modeLabel="Survival"
          score={score}
          maxTotalScore={tachoMax}
          currentIndex={currentIndex}
          survivalMultiplier={multiplier}
          survivalLives={lives}
        />
      </div>

      <AnimatePresence>
        {roundState === "revealed" && reveal && (
          <RoundResult
            reveal={reveal}
            round={currentRound}
            totalRounds={isGameOver ? currentRound : Infinity}
            totalScore={score}
            imageRating={imageRating}
            imageReported={imageReported}
            onRate={handleRateImage}
            onReport={handleReportImage}
            onNext={() => void handleNext()}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
