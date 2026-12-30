"use client";
// Time Attack: name as many cars as possible before one shared clock runs out.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { Check, X } from "lucide-react";
import { useGameLoader } from "@/app/_hooks/useGameLoader";
import { usePlayerId } from "@/app/_hooks/usePlayerId";
import { useTimeAttack } from "@/app/_hooks/useTimeAttack";
import { CountdownBar } from "@/app/components/ui/CountdownBar";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { ScoringIntro, shouldShowIntro } from "@/app/components/ui/ScoringIntro";
import { GameMode } from "@/app/lib/constants";
import { maxGameScore } from "@/app/lib/game";
import { getModeLabel } from "@/app/lib/modes";
import { ChoiceGrid } from "./ChoiceGrid";
import { GameHeader } from "./GameHeader";
import { GameLoadingScreen } from "./GameLoadingScreen";
import { LeaveGameDialog } from "./LeaveGameDialog";
import { RoundImage } from "./RoundImage";
import { ScoreSidebar } from "./ScoreSidebar";
import { SessionLostScreen } from "./SessionLostScreen";
import { SubmitError } from "./SubmitError";

const MODE = GameMode.TimeAttack;

interface Props {
  username: string;
  filter: string;
  cfToken?: string;
  onReplay: () => void;
}

export function TimeAttackGame({ username, filter, cfToken, onReplay }: Props) {
  const router = useRouter();
  const playerId = usePlayerId();
  const { gameData, loading, error, retrying } = useGameLoader({ mode: MODE, username, filter, cfToken, playerId });
  const [isIntroVisible, setIsIntroVisible] = useState(() => shouldShowIntro(MODE));
  const [isLeaving, setIsLeaving] = useState(false);
  const {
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
  } = useTimeAttack({ gameData, username, isStarted: gameData !== null && !isIntroVisible });

  if (loading) return <GameLoadingScreen isRetrying={retrying} />;
  if (error) return <ErrorScreen message={error} onRetry={onReplay} />;
  if (isSessionLost) return <SessionLostScreen onReplay={onReplay} />;
  if (!gameData || !round) return null;

  const modeLabel = getModeLabel(MODE);
  const choices = gameData.easyChoices?.[round.roundId] ?? [];
  const totalRounds = gameData.rounds.length;
  const progress = { label: "Car", value: currentIndex + 1 };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <AnimatePresence>
        {isIntroVisible && <ScoringIntro mode={MODE} onDismiss={() => setIsIntroVisible(false)} />}
      </AnimatePresence>

      <GameHeader
        modeLabel={modeLabel}
        username={username}
        currentIndex={currentIndex}
        totalRounds={totalRounds}
        score={score}
        progress={progress}
        onBack={() => setIsLeaving(true)}
      />

      <div className="flex-1 max-w-7xl mx-auto w-full px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
        <div className="space-y-4">
          <CountdownBar
            label="Time left"
            durationMs={timeLimitMs}
            startRef={clockStartRef}
            isRunning={!isIntroVisible && phase === "playing"}
          />

          {/* The key swaps the photo at once, so an old car never sits above the next car's choices */}
          <RoundImage key={round.roundId} imageUrl={round.imageUrl} currentIndex={currentIndex} roundState="answering" />

          <div className="glass-panel rounded-2xl p-5 border border-white/10 space-y-4">
            {phase === "failed" ? (
              <SubmitError onRetry={handleRetry} />
            ) : (
              <ChoiceGrid
                key={round.roundId}
                choices={choices}
                selectedId={null}
                isSubmitting={false}
                isDisabled={phase !== "playing"}
                onChoose={(id) => handleAnswer(id, choices.find((c) => c.vehicleId === id)?.label ?? "")}
              />
            )}
            <p role="status" className="flex min-h-5 items-center gap-2 text-sm font-bold">
              {phase === "finishing" && "Time's up! Adding up your score…"}
              {phase === "playing" && lastChecked && (
                <>
                  {lastChecked.isCorrect
                    ? <Check aria-label="Correct" className="w-4 h-4 text-green-400" />
                    : <X aria-label="Wrong" className="w-4 h-4 text-orange-400" />}
                  Last car: {lastChecked.correctLabel}
                </>
              )}
            </p>
          </div>
        </div>

        <ScoreSidebar
          mode={MODE}
          modeLabel={modeLabel}
          score={score}
          maxTotalScore={maxGameScore(MODE, totalRounds)}
          currentIndex={currentIndex}
          totalRounds={totalRounds}
          progress={progress}
        />
      </div>

      <AnimatePresence>
        {isLeaving && (
          <LeaveGameDialog
            detail="Your progress in this game will be lost. The clock is still running."
            onStay={() => setIsLeaving(false)}
            onLeave={() => router.push("/")}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
