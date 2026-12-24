"use client";
// Daily challenge game screen — uses session-based loading and grading.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Trophy, Flame, Star } from "lucide-react";
import { CountdownBar } from "@/app/components/ui/CountdownBar";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { LoadingScreen } from "@/app/components/ui/LoadingScreen";
import { GameMode } from "@/app/lib/constants";
import { maxGameScore } from "@/app/lib/game";
import { MODE_CONFIG } from "@/app/lib/mode-config";
import { DailyCompletionScreen } from "./DailyCompletionScreen";
import { DailySavedResult } from "./DailySavedResult";
import { ChoiceGrid } from "./GameScreen/ChoiceGrid";
import { GameHeader } from "./GameScreen/GameHeader";
import { GiveUpButton } from "./GameScreen/GiveUpButton";
import { LeaveGameDialog } from "./GameScreen/LeaveGameDialog";
import { RoundImage } from "./GameScreen/RoundImage";
import { RoundReveal } from "./GameScreen/RoundReveal";
import { ScoreSidebar } from "./GameScreen/ScoreSidebar";
import { SubmitError } from "./GameScreen/SubmitError";
import { useDailyChallengeLoader } from "@/app/_hooks/useDailyChallengeLoader";
import type { DailyChallengeData } from "@/app/_hooks/useDailyChallengeLoader";
import { useDailyChallengeSession } from "@/app/_hooks/useDailyChallengeSession";
import { useDailyHistory } from "@/app/_hooks/useDailyHistory";
import { useImageFeedback } from "@/app/_hooks/useImageFeedback";
import { usePlayerId } from "@/app/_hooks/usePlayerId";

interface Props {
  username?: string;
  date?: string;
}

export default function DailyChallengeScreen({ username = "", date }: Props) {
  const playerId = usePlayerId();
  const { data, loading, error, existingSessionId } = useDailyChallengeLoader({ date, playerId });

  if (loading) return <LoadingScreen />;
  if (existingSessionId) return <DailySavedResult sessionId={existingSessionId} />;
  if (error || !data) return <ErrorScreen message={error ?? "Failed to load daily challenge."} />;
  return <DailyChallengeGame data={data} username={username} />;
}

function DailyChallengeGame({ data, username }: { data: DailyChallengeData; username: string }) {
  const router = useRouter();
  const { recordGame } = useDailyHistory();
  const [currentIndex, setCurrentIndex] = useState(data.roundScores.length);
  const [isLeaving, setIsLeaving] = useState(false);

  const {
    roundState, selectedChoiceId, isSubmitting, score, reveal, hasSubmitError, round, roundStartRef,
    handleAnswer, handleGiveUp, handleRetry, handleNext,
  } = useDailyChallengeSession({ data, currentIndex, setCurrentIndex });
  const { imageRating, imageReported, handleRateImage, handleReportImage } = useImageFeedback(round?.imageId ?? null);

  const isAnswerLocked = isSubmitting || hasSubmitError || selectedChoiceId !== null;

  function handleContinue() {
    if (reveal?.isFinal) recordGame(data.date, data.sessionId);
    handleNext();
  }

  if (roundState === "complete" && reveal) {
    return (
      <DailyCompletionScreen
        totalScore={reveal.totalScore ?? score}
        rank={reveal.rank ?? 1}
        totalPlayers={reveal.totalPlayers ?? 1}
        topPercent={reveal.topPercent ?? 1}
      />
    );
  }

  // Game level loaded successfully.
  if (!round) return <ErrorScreen message="Something went wrong." />;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <GameHeader
        modeLabel="Daily Challenge"
        username={username}
        currentIndex={currentIndex}
        totalRounds={data.rounds.length}
        score={score}
        onBack={() => setIsLeaving(true)}
      />

      <div className="flex-1 max-w-7xl mx-auto w-full px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
        <div className="space-y-4">
          <RoundImage
            imageUrl={round.imageUrl}
            currentIndex={currentIndex}
            isHardcore={false}
            roundState={roundState === "revealed" ? "revealed" : "answering"}
            visiblePanels={[]}
          />

          <CountdownBar
            key={currentIndex}
            label="Time left"
            durationMs={MODE_CONFIG[GameMode.Daily].timeLimitMs}
            startRef={roundStartRef}
            isRunning={roundState === "answering" && !isAnswerLocked}
          />

          <AnimatePresence mode="wait">
            {roundState === "answering" && (
              <motion.div
                key={`choices-${currentIndex}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="glass-panel rounded-2xl p-5 border border-white/10"
              >
                <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase mb-4">
                  Choose the correct make &amp; model
                </p>

                {round.bonusFlags.isHardcore || round.bonusFlags.isCotd || round.bonusFlags.isRareFind ? (
                  <div className="flex flex-wrap gap-2 mb-4">
                    {round.bonusFlags.isHardcore && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-widest uppercase text-red-400 border border-red-400/30 bg-red-400/10 rounded-full px-3 py-1">
                        <Flame className="w-3 h-3" /> Hardcore
                      </span>
                    )}
                    {round.bonusFlags.isCotd && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-widest uppercase text-orange-400 border border-orange-400/30 bg-orange-400/10 rounded-full px-3 py-1">
                        <Trophy className="w-3 h-3" /> Car of the Day
                      </span>
                    )}
                    {round.bonusFlags.isRareFind && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-widest uppercase text-yellow-400 border border-yellow-400/30 bg-yellow-400/10 rounded-full px-3 py-1">
                        <Star className="w-3 h-3" /> Rare Find
                      </span>
                    )}
                  </div>
                ) : null}

                <ChoiceGrid
                  choices={round.distractors}
                  selectedId={selectedChoiceId}
                  isSubmitting={isSubmitting}
                  isDisabled={isAnswerLocked}
                  onChoose={handleAnswer}
                />
                {hasSubmitError && <SubmitError onRetry={handleRetry} />}
                <GiveUpButton isDisabled={isAnswerLocked} onGiveUp={handleGiveUp} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <ScoreSidebar
          mode="daily"
          modeLabel="Daily Challenge"
          score={score}
          maxTotalScore={maxGameScore(GameMode.Daily, data.rounds.length)}
          currentIndex={currentIndex}
          totalRounds={data.rounds.length}
        />
      </div>

      <AnimatePresence>
        {roundState === "revealed" && reveal && !isLeaving && (
          <RoundReveal
            reveal={reveal}
            round={currentIndex + 1}
            totalRounds={data.rounds.length}
            totalScore={score}
            imageRating={imageRating}
            imageReported={imageReported}
            onRate={handleRateImage}
            onReport={handleReportImage}
            onNext={handleContinue}
          />
        )}
        {isLeaving && (
          <LeaveGameDialog
            detail="Your answers so far are saved. You can come back and finish the remaining rounds. The clock is still running."
            onStay={() => setIsLeaving(false)}
            onLeave={() => router.push("/")}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
