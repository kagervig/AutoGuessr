"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { GameMode } from "@/app/lib/constants";
import type { RevealVariant } from "@/app/lib/mode-config";
import { getModeLabel } from "@/app/lib/modes";
import {
  ScoringIntro,
  shouldShowIntro,
} from "@/app/components/ui/ScoringIntro";
import { CountdownBar } from "@/app/components/ui/CountdownBar";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { LoadingScreen } from "@/app/components/ui/LoadingScreen";
import { BotCheck } from "../BotCheck";
import { RoundResult } from "../RoundResult";
import { GameHeader } from "./GameHeader";
import { RoundImage } from "./RoundImage";
import { AnswerSection } from "./AnswerSection";
import { LeaveGameDialog } from "./LeaveGameDialog";
import { PairPicker } from "./PairPicker";
import { ScoreSidebar } from "./ScoreSidebar";
import { PracticeCompleteScreen } from "./PracticeCompleteScreen";
import { useGameLoader } from "@/app/_hooks/useGameLoader";
import { useRoundTimer } from "@/app/_hooks/useRoundTimer";
import { useGameSession } from "@/app/_hooks/useGameSession";
import { usePlayerId } from "@/app/_hooks/usePlayerId";

interface Props {
  mode: string;
  username: string;
  filter: string;
  revealVariant?: RevealVariant;
}

interface GameProps extends Props {
  cfToken?: string;
  onReplay: () => void;
}

// Replaying uses the same URL, so a changing key is what clears the finished game.
export default function GameScreen(props: Props) {
  const [playId, setPlayId] = useState(0);
  return (
    <BotCheck key={playId}>
      {(cfToken) => <Game {...props} cfToken={cfToken} onReplay={() => setPlayId((id) => id + 1)} />}
    </BotCheck>
  );
}

// ─── Main Game component ───────────────────────────────────────────────────

function Game({ mode, username, filter, revealVariant = "mosaic", cfToken, onReplay }: GameProps) {
  const router = useRouter();
  const playerId = usePlayerId();

  const { gameData, loading, error, mediumYearGuessing, retrying } = useGameLoader({ mode, username, filter, cfToken, playerId });
  const [introVisible, setIntroVisible] = useState(() => shouldShowIntro(mode));

  // currentIndex is declared here so it can be passed to both useRoundTimer and useGameSession.
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);

  // handleTimeoutRef is declared before useRoundTimer so it can be passed as onTimeout.
  // useGameSession syncs it to the latest handleTimeout internally.
  const handleTimeoutRef = useRef<() => void>(() => {});

  const {
    revealStep,
    timeLimitMs,
    hasSubmittedRef,
    roundStartRef,
    currentRoundIdRef,
    currentRoundImageUrlRef,
    autoSubmitRef,
    revealStepRef,
    revealIntervalRef,
  } = useRoundTimer({ mode, gameData, currentIndex, introVisible, onTimeout: handleTimeoutRef });

  const {
    roundState,
    selectedEasyId,
    isSubmitting,
    score,
    reveal,
    completedRounds,
    practiceComplete,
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
    handleMediumSubmit,
    handleHardSubmit,
    handleNext,
    handleRateImage,
    handleReportImage,
  } = useGameSession({
    mode,
    username,
    filter,
    gameData,
    mediumYearGuessing,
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
  });

  if (loading) {
    return (
      <LoadingScreen>
        {retrying && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 glass-panel rounded-xl px-5 py-3 text-sm text-white">
            Error loading game, please wait.
          </div>
        )}
      </LoadingScreen>
    );
  }

  if (error) return <ErrorScreen message={error} onRetry={onReplay} />;

  if (isSessionLost) {
    return (
      <ErrorScreen
        message="This game's session has expired, so it can't continue. Your browser may have cleared its cookies."
        retryLabel="Start Another Game"
        onRetry={onReplay}
      />
    );
  }

  if (!gameData || !round) return null;

  const modeLabel = getModeLabel(mode);
  const streak = round.pair ? completedRounds.filter((r) => r.isCorrect).length : undefined;

  // Practice complete screen (shown only after a game in practice mode is completed)
  if (practiceComplete) {
    return (
      <PracticeCompleteScreen
        username={username}
        completedRounds={completedRounds}
        onPlayAgain={onReplay}
        onBack={() => router.push("/")}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <AnimatePresence>
        {introVisible && (
          <ScoringIntro mode={mode} onDismiss={() => setIntroVisible(false)} />
        )}
      </AnimatePresence>

      <GameHeader
        modeLabel={modeLabel}
        username={username}
        currentIndex={currentIndex}
        totalRounds={gameData.rounds.length}
        score={score}
        streak={streak}
        onBack={() => setIsLeaving(true)}
      />

      {/* Main layout */}
      <div className="flex-1 max-w-7xl mx-auto w-full px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
        {/* Left column */}
        <div className="space-y-4">
          {round.pair ? (
            <PairPicker
              pair={round.pair}
              nextPair={gameData.rounds[currentIndex + 1]?.pair}
              selectedId={selectedEasyId}
              isDisabled={roundState === "revealed" || isSubmitting || hasSubmitError}
              hasSubmitError={hasSubmitError}
              onPick={handleEasyAnswer}
              onRetry={handleRetry}
            />
          ) : (
            <RoundImage
              imageUrl={round.imageUrl}
              currentIndex={currentIndex}
              roundState={roundState}
              reveal={mode === GameMode.Hardcore ? { variant: revealVariant, step: revealStep } : undefined}
            />
          )}

          {timeLimitMs !== null && (
            <CountdownBar
              key={currentIndex}
              label="Time left"
              durationMs={timeLimitMs}
              startRef={roundStartRef}
              isRunning={roundState === "answering" && !introVisible && !isSubmitting && !hasSubmitError}
            />
          )}

          {!round.pair && (
            <AnswerSection
              mode={mode}
              currentIndex={currentIndex}
              roundState={roundState}
              choices={choices}
              selectedEasyId={selectedEasyId}
              isSubmitting={isSubmitting}
              hasSubmitError={hasSubmitError}
              makes={gameData.makes ?? []}
              mediumYearGuessing={mediumYearGuessing}
              onEasyAnswer={handleEasyAnswer}
              onMediumSubmit={handleMediumSubmit}
              onHardSubmit={handleHardSubmit}
              onGiveUp={handleTimeout}
              onRetry={handleRetry}
            />
          )}
        </div>

        {/* Right column */}
        <ScoreSidebar
          mode={mode}
          modeLabel={modeLabel}
          score={score}
          maxTotalScore={maxTotalScore}
          currentIndex={currentIndex}
          totalRounds={gameData.rounds.length}
          streak={streak}
        />
      </div>

      <AnimatePresence>
        {roundState === "revealed" && reveal && !isLeaving && (
          <RoundResult
            reveal={reveal}
            isLast={isLastRound}
            hasImageFeedback={!round.pair}
            totalScore={score}
            imageRating={imageRating}
            imageReported={imageReported}
            onRate={handleRateImage}
            onReport={handleReportImage}
            onNext={handleNext}
          />
        )}
        {isLeaving && (
          <LeaveGameDialog
            detail={`Your progress in this game will be lost.${timeLimitMs !== null ? " The clock is still running." : ""}`}
            onStay={() => setIsLeaving(false)}
            onLeave={() => router.push("/")}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
