"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { GameMode } from "@/app/lib/constants";
import { getModeLabel } from "@/app/lib/modes";
import { RulePack } from "../RulePack/RulePack";
import { isRulesHidden, setRulesHidden, shouldAutoOpenRules } from "../RulePack/dismissal";
import { CountdownBar } from "@/app/components/ui/CountdownBar";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { BotCheck } from "../BotCheck";
import { RoundResult } from "../RoundResult";
import { GameHeader } from "./GameHeader";
import { RoundImage } from "./RoundImage";
import { AnswerSection } from "./AnswerSection";
import { GameLoadingScreen } from "./GameLoadingScreen";
import { LeaveGameDialog } from "./LeaveGameDialog";
import { PairPicker } from "./PairPicker";
import { ScoreSidebar } from "./ScoreSidebar";
import { SessionLostScreen } from "./SessionLostScreen";
import { TimeAttackGame } from "./TimeAttackGame";
import { useGameLoader } from "@/app/_hooks/useGameLoader";
import { useRoundTimer } from "@/app/_hooks/useRoundTimer";
import { useGameSession } from "@/app/_hooks/useGameSession";
import { usePlayerId } from "@/app/_hooks/usePlayerId";

interface Props {
  mode: string;
  username: string;
}

interface GameProps extends Props {
  cfToken?: string;
  onReplay: () => void;
}

// Replaying uses the same URL, so a changing key is what clears the finished game.
export default function GameScreen(props: Props) {
  const [playId, setPlayId] = useState(0);
  const ModeGame = props.mode === GameMode.TimeAttack ? TimeAttackGame : Game;
  return (
    <BotCheck key={playId}>
      {(cfToken) => <ModeGame {...props} cfToken={cfToken} onReplay={() => setPlayId((id) => id + 1)} />}
    </BotCheck>
  );
}

// ─── Main Game component ───────────────────────────────────────────────────

function Game({ mode, username, cfToken, onReplay }: GameProps) {
  const router = useRouter();
  const playerId = usePlayerId();

  const { gameData, loading, error, retrying } = useGameLoader({ mode, username, cfToken, playerId });
  // introVisible gates the clock (it waits while the rules show). isRulesOpen is the ? button and must never
  // reach useRoundTimer, or pressing ? would restart the round.
  const [introVisible, setIntroVisible] = useState(() => shouldAutoOpenRules(mode));
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [isHidden, setIsHidden] = useState(() => isRulesHidden(mode));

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
  } = useGameSession({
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
  });

  // If the round ends (answer or timeout) while the ? rules are open, close them so the result shows.
  if (roundState === "revealed" && isRulesOpen) setIsRulesOpen(false);

  if (loading) return <GameLoadingScreen isRetrying={retrying} />;
  if (error) return <ErrorScreen message={error} onRetry={onReplay} />;
  if (isSessionLost) return <SessionLostScreen onReplay={onReplay} />;
  if (!gameData || !round) return null;

  const modeLabel = getModeLabel(mode);
  const progress = round.pair
    ? { label: "Streak", value: completedRounds.filter((r) => r.isCorrect).length }
    : undefined;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {(introVisible || isRulesOpen) && (
        <RulePack
          mode={mode as GameMode}
          isReplay={isRulesOpen && !introVisible}
          isHidden={isHidden}
          onHiddenChange={(hidden) => {
            setIsHidden(hidden);
            setRulesHidden(mode, hidden);
          }}
          onClose={() => {
            setIntroVisible(false);
            setIsRulesOpen(false);
          }}
        />
      )}

      <GameHeader
        modeLabel={modeLabel}
        username={username}
        currentIndex={currentIndex}
        totalRounds={gameData.rounds.length}
        score={score}
        progress={progress}
        onBack={() => setIsLeaving(true)}
        mode={mode as GameMode}
        onOpenRules={() => setIsRulesOpen(true)}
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
              reveal={round.reveal}
              revealStep={revealStep}
            />
          )}

          <CountdownBar
            key={currentIndex}
            label="Time left"
            durationMs={timeLimitMs}
            startRef={roundStartRef}
            isRunning={roundState === "answering" && !introVisible && !isSubmitting && !hasSubmitError}
          />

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
              onEasyAnswer={handleEasyAnswer}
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
          progress={progress}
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
            detail="Your progress in this game will be lost. The clock is still running."
            onStay={() => setIsLeaving(false)}
            onLeave={() => router.push("/")}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
