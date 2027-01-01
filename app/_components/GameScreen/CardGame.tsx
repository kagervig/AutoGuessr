"use client";
// Rookie, Standard and Hardcore as a pack of trading cards: open the pack, name each car, and fill in its card.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { ArrowLeft, HelpCircle } from "lucide-react";
import { CountdownBar } from "@/app/components/ui/CountdownBar";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { useGameLoader, type GameData } from "@/app/_hooks/useGameLoader";
import { useGameSession } from "@/app/_hooks/useGameSession";
import { usePlayerId } from "@/app/_hooks/usePlayerId";
import { useRoundTimer } from "@/app/_hooks/useRoundTimer";
import { GameMode } from "@/app/lib/constants";
import { needsYear } from "@/app/lib/mode-config";
import { getModeStyle } from "@/app/lib/mode-theme";
import { getModeLabel } from "@/app/lib/modes";
import { getFoilStyle, type PackColor } from "@/app/lib/pack-colors";
import { cn } from "@/app/lib/utils";
import { AnswerButtons } from "../DailyPack/AnswerButtons";
import { OPENING_HINTS } from "../DailyPack/openings";
import { PackCard, type PackCardReveal } from "../DailyPack/PackCard";
import { ENTRANCE_MS, SealedPack } from "../DailyPack/SealedPack";
import { CONTROL_BUTTON_CLASS, useContinueFocus, useFrontTap, usePackResult, usePackTable } from "../DailyPack/usePackTable";
import { ImageFeedbackButtons } from "../ImageFeedbackButtons";
import type { RevealInfo } from "../RoundResult";
import { RulePack } from "../RulePack/RulePack";
import { isRulesHidden, setRulesHidden, shouldAutoOpenRules } from "../RulePack/dismissal";
import StandardModeInput from "../StandardModeInput";
import { GameLoadingScreen } from "./GameLoadingScreen";
import { LeaveGameDialog } from "./LeaveGameDialog";
import { describePoints } from "./describe-points";
import { SessionLostScreen } from "./SessionLostScreen";
import { SubmitError } from "./SubmitError";
import styles from "../DailyPack/DailyPack.module.css";

interface Props {
  mode: string;
  username: string;
  packColor: PackColor;
  cfToken?: string;
  onReplay: () => void;
}

export function CardGame(props: Props) {
  const { mode, username, cfToken, onReplay } = props;
  const playerId = usePlayerId();
  const { gameData, loading, error, retrying } = useGameLoader({ mode, username, cfToken, playerId });

  if (loading) return <GameLoadingScreen isRetrying={retrying} />;
  if (error) return <ErrorScreen message={error} onRetry={onReplay} />;
  if (!gameData) return null;
  return <CardTable {...props} gameData={gameData} />;
}

function CardTable({ mode, username, packColor, onReplay, gameData }: Props & { gameData: GameData }) {
  const router = useRouter();
  const gameMode = mode as GameMode;
  const modeLabel = getModeLabel(mode);
  const setName = `${modeLabel} Pack`;
  const cardCount = gameData.rounds.length;

  const [currentIndex, setCurrentIndex] = useState(0);
  const table = usePackTable({ cardCount, currentIndex, setName });
  const {
    deck, opening, phase, isAutoOpening, isPhotoVisible, isPhotoSettled, isZoomed, canContinue, burstRound,
    rootRef, stageRef, finishedFaceRef, continueRef, toggleInspect,
  } = table;

  const [isLeaving, setIsLeaving] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  // The first open is the rule cards before the pack; later opens come from the ? button.
  const [rulesReplay, setRulesReplay] = useState(false);
  const [isHidden, setIsHidden] = useState(() => isRulesHidden(mode));
  const [pastReveals, setPastReveals] = useState<Record<number, PackCardReveal>>({});
  const [givenUpRounds, setGivenUpRounds] = useState<ReadonlySet<number>>(new Set());

  // handleTimeoutRef is declared before useRoundTimer so it can be passed as onTimeout.
  // useGameSession syncs it to the latest handleTimeout internally.
  const [handleTimeoutRef] = useState(() => ({ current: () => {} }));
  const {
    revealStep, timeLimitMs, hasSubmittedRef, roundStartRef, currentRoundIdRef, currentRoundImageUrlRef,
    autoSubmitRef, revealStepRef, revealIntervalRef,
    // The clock waits until the card is turned over
  } = useRoundTimer({ mode, gameData, currentIndex, introVisible: !isPhotoVisible, onTimeout: handleTimeoutRef });
  const {
    roundState, selectedEasyId, isSubmitting, score, reveal, completedRounds, hasSubmitError, isSessionLost,
    imageRating, imageReported, round, choices, isLastRound, handleTimeout, handleRetry, handleEasyAnswer,
    handleHardSubmit, handleNext, handleRateImage, handleReportImage,
  } = useGameSession({
    mode, username, gameData, currentIndex, setCurrentIndex, handleTimeoutRef, hasSubmittedRef, roundStartRef,
    currentRoundIdRef, currentRoundImageUrlRef, autoSubmitRef, revealStepRef, revealIntervalRef,
  });

  const cardReveal = useMemo(() => reveal && toCardReveal(reveal), [reveal]);
  const isAnswering = isPhotoVisible && roundState === "answering";
  const isAnswerLocked = isSubmitting || hasSubmitError || selectedEasyId !== null;

  usePackResult(table, cardReveal);
  useContinueFocus(table, isLeaving);
  useFrontTap(table, isAnswering && !isAnswerLocked);

  // The rules come before the pack, once it has landed.
  useEffect(() => {
    if (!shouldAutoOpenRules(mode)) return;
    const timer = setTimeout(() => {
      setRulesReplay(false);
      setIsRulesOpen(true);
    }, ENTRANCE_MS);
    return () => clearTimeout(timer);
  }, [mode]);

  // If the round ends (answer or timeout) while the ? rules are open, close them so the result shows.
  const [seenReveal, setSeenReveal] = useState(reveal);
  if (reveal !== seenReveal) {
    setSeenReveal(reveal);
    if (reveal) setIsRulesOpen(false);
  }

  function handleGiveUp() {
    setGivenUpRounds((rounds) => new Set(rounds).add(currentIndex));
    handleTimeout();
  }

  async function handleContinue() {
    if (!cardReveal) return;
    await table.tuckFront();
    setPastReveals((past) => ({ ...past, [currentIndex]: cardReveal }));
    await handleNext();
  }

  function getRoundResult(index: number): "correct" | "missed" | "current" | null {
    const completed = completedRounds[index];
    if (completed) return completed.isCorrect ? "correct" : "missed";
    return index === currentIndex ? "current" : null;
  }

  if (isSessionLost) return <SessionLostScreen onReplay={onReplay} />;
  if (!round) return null;

  return (
    <main ref={rootRef} className={styles.root} style={getFoilStyle(packColor)}>
      <header className={styles.header}>
        <div className={cn(styles.column, "h-full px-3.5 flex items-center justify-between gap-3 text-sm font-bold")}>
          <button type="button" onClick={() => setIsLeaving(true)} className="min-h-11 pr-3 flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" /> Home
          </button>
          <span className="font-extrabold">{modeLabel}</span>
          <div className="flex items-center gap-1">
            <span className="min-w-14 max-w-28 truncate text-right text-white/60">{username}</span>
            <button
              type="button"
              data-rules-button
              onClick={() => {
                setRulesReplay(true);
                setIsRulesOpen(true);
              }}
              aria-label={`How ${modeLabel} works`}
              style={getModeStyle(gameMode)}
              className="grid place-items-center w-11 h-11 rounded-full text-[var(--mode-color)] hover:bg-white/10 transition-colors"
            >
              <HelpCircle className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <div ref={stageRef} className={styles.stage}>
        {phase !== "playing" && (
          <div className={cn(styles.column, "relative h-full px-4 pt-4 pb-3 flex flex-col items-center text-center")}>
            <p role="status" className="text-xl font-extrabold text-balance">
              {phase === "sealed"
                ? OPENING_HINTS[opening]
                : `${cardCount} cards. ${timeLimitMs / 1000} seconds each.`}
            </p>
            {phase === "sealed" && (
              <button
                type="button"
                onClick={table.openPack}
                disabled={isAutoOpening}
                className="mt-auto min-h-12 px-5 font-bold underline underline-offset-4 disabled:opacity-50"
              >
                Open it for me
              </button>
            )}
          </div>
        )}

        {phase === "playing" && (
          <div className={cn(styles.column, "relative h-full px-3.5 pb-[68px] flex flex-col")} inert={isZoomed}>
            <div className="h-11 flex items-center justify-between gap-3 font-extrabold">
              <p>Card {currentIndex + 1} of {cardCount}</p>
              <div className={styles.progress} aria-hidden="true">
                {gameData.rounds.map((r, i) => {
                  const result = getRoundResult(i);
                  return <i key={r.roundId} className={result ? styles[result] : undefined} />;
                })}
              </div>
              <p className="text-xl font-black tabular-nums">
                {score.toLocaleString()}<span className="sr-only"> points</span>
              </p>
            </div>
            <div className="mt-auto space-y-2">
              <CountdownBar
                key={currentIndex}
                label="Time left"
                durationMs={timeLimitMs}
                startRef={roundStartRef}
                isRunning={isAnswering && !isSubmitting && !hasSubmitError}
              />
              <div className={styles.answerArea}>
                {!isPhotoSettled && <p role="status" className="pt-8 text-center text-white/60">Loading photo</p>}
                {hasSubmitError && <SubmitError onRetry={handleRetry} />}
                {isPhotoVisible && !hasSubmitError && (
                  needsYear(mode) ? (
                    roundState === "answering" && (
                      <StandardModeInput
                        key={currentIndex}
                        isCompact
                        makes={gameData.makes ?? []}
                        disabled={isSubmitting}
                        onSubmit={handleHardSubmit}
                      />
                    )
                  ) : (
                    <AnswerButtons
                      choices={choices}
                      selectedId={selectedEasyId}
                      correctLabel={reveal?.correctLabel ?? null}
                      isDisabled={isAnswerLocked || reveal !== null}
                      onChoose={handleEasyAnswer}
                    />
                  )
                )}
              </div>
            </div>
          </div>
        )}

        <div className={styles.table}>
          {phase === "sealed" && (
            <SealedPack
              deck={deck}
              opening={opening}
              name={setName}
              cardCount={cardCount}
              isAutoOpening={isAutoOpening}
              onOpened={table.handleOpened}
            />
          )}
          {gameData.rounds.map((r, i) => (
            <PackCard
              key={r.roundId}
              round={r}
              tag={modeLabel}
              setName={setName}
              cover={r.reveal && {
                reveal: r.reveal,
                step: revealStep,
                isActive: i === currentIndex && isAnswering,
              }}
              cardNumber={i + 1}
              cardCount={cardCount}
              reveal={i === currentIndex ? cardReveal : (pastReveals[i] ?? null)}
              hasGivenUp={givenUpRounds.has(i)}
              isFront={i === currentIndex && isPhotoVisible}
              isBurstVisible={burstRound === i}
              onInspect={i === currentIndex && isAnswering && !isAnswerLocked ? toggleInspect : null}
              attach={(element) => deck.attach(i, element)}
              finishedFaceRef={i === currentIndex ? finishedFaceRef : undefined}
              onPhotoSettled={() => table.handlePhotoSettled(i)}
            />
          ))}
          {isZoomed && (
            <div className={styles.veil} onClick={isAnswering && !isAnswerLocked ? toggleInspect : undefined} />
          )}
        </div>

        <div className={styles.controls}>
          <div className={cn(styles.column, "px-3.5 pb-2.5")}>
            {isAnswering && !hasSubmitError && (
              <div className="h-[58px] flex items-center justify-center">
                {isZoomed ? (
                  <button type="button" onClick={toggleInspect} className={CONTROL_BUTTON_CLASS}>
                    Back to the answers
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleGiveUp}
                    disabled={isAnswerLocked}
                    className="min-h-12 px-6 text-[15px] font-bold underline underline-offset-4 disabled:opacity-50"
                  >
                    Give Up
                  </button>
                )}
              </div>
            )}
            {canContinue && reveal && (
              <>
                <p className="mb-1 text-center text-sm font-bold">{describePoints(reveal)}</p>
                <div className="h-[58px] flex items-center gap-3">
                  <ImageFeedbackButtons
                    imageRating={imageRating}
                    imageReported={imageReported}
                    onRate={handleRateImage}
                    onReport={handleReportImage}
                  />
                  <button ref={continueRef} type="button" onClick={handleContinue} className={CONTROL_BUTTON_CLASS}>
                    {isLastRound ? "See your score" : "Next"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <p role="status" className="sr-only">
        {reveal && `${reveal.isCorrect ? "Correct" : "Miss. The answer is"} ${reveal.correctLabel}.`}
      </p>

      {isRulesOpen && (
        <RulePack
          mode={gameMode}
          isReplay={rulesReplay}
          hasPack={false}
          isHidden={isHidden}
          onHiddenChange={(hidden) => {
            setIsHidden(hidden);
            setRulesHidden(mode, hidden);
          }}
          onClose={() => setIsRulesOpen(false)}
        />
      )}

      <AnimatePresence>
        {isLeaving && (
          <LeaveGameDialog
            detail="Your progress in this game will be lost. The clock is still running."
            onStay={() => setIsLeaving(false)}
            onLeave={() => router.push("/")}
          />
        )}
      </AnimatePresence>
    </main>
  );
}

function toCardReveal(reveal: RevealInfo): PackCardReveal {
  return {
    correct: reveal.isCorrect,
    vehicle: reveal.vehicle ?? null,
    correctLabel: reveal.correctLabel,
    guessedLabel: reveal.guessLabel,
    score: reveal.pointsEarned,
    bonusesEarned: [
      { type: "rareFind", points: reveal.breakdown?.proBonus ?? 0 },
      { type: "cotd", points: reveal.breakdown?.dailyDiscoveryBonus ?? 0 },
    ].filter((bonus) => bonus.points > 0),
  };
}
