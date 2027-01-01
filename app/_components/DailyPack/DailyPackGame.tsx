"use client";
// The Daily Challenge as a pack of trading cards: open the pack, name each car, and send its card to the back of the deck.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { ArrowLeft, HelpCircle } from "lucide-react";
import { CountdownBar } from "@/app/components/ui/CountdownBar";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { useGameStart } from "@/app/components/GameStart/GameStartProvider";
import type { DailyChallengeData } from "@/app/_hooks/useDailyChallengeLoader";
import { useDailyChallengeSession } from "@/app/_hooks/useDailyChallengeSession";
import type { DailyChallengeReveal } from "@/app/_hooks/useDailyChallengeSession";
import { useDailyHistory } from "@/app/_hooks/useDailyHistory";
import { useImageFeedback } from "@/app/_hooks/useImageFeedback";
import { GameMode } from "@/app/lib/constants";
import { MODE_CONFIG } from "@/app/lib/mode-config";
import { getModeStyle } from "@/app/lib/mode-theme";
import { getFoilStyle, type PackColor } from "@/app/lib/pack-colors";
import { cn } from "@/app/lib/utils";
import { RulePack } from "../RulePack/RulePack";
import { isRulesHidden, setRulesHidden, shouldAutoOpenRules } from "../RulePack/dismissal";
import { DailyCompletionScreen } from "../DailyCompletionScreen";
import { LeaveGameDialog } from "../GameScreen/LeaveGameDialog";
import { SubmitError } from "../GameScreen/SubmitError";
import { ImageFeedbackButtons } from "../ImageFeedbackButtons";
import { AnswerButtons } from "./AnswerButtons";
import { OPENING_HINTS } from "./openings";
import { PackCard } from "./PackCard";
import { ENTRANCE_MS, SealedPack } from "./SealedPack";
import { CONTROL_BUTTON_CLASS, useContinueFocus, useFrontTap, usePackResult, usePackTable } from "./usePackTable";
import styles from "./DailyPack.module.css";


interface Props {
  data: DailyChallengeData;
  username: string;
  packColor: PackColor;
}

export function DailyPackGame({ data, username, packColor }: Props) {
  const router = useRouter();
  const { recordGame } = useDailyHistory();
  const cardCount = data.rounds.length;
  const answeredCount = data.roundScores.length;

  const [isLeaving, setIsLeaving] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  // The first open is the rule cards before the pack; later opens come from the ? button.
  const [rulesReplay, setRulesReplay] = useState(false);
  const [isHidden, setIsHidden] = useState(() => isRulesHidden(GameMode.Daily));
  const hasAutoOpenedRules = useRef(false);
  const { isCovering } = useGameStart();
  const [currentIndex, setCurrentIndex] = useState(answeredCount);
  const [pastReveals, setPastReveals] = useState<Record<number, DailyChallengeReveal>>({});

  const table = usePackTable({ cardCount, answeredCount, currentIndex });
  const {
    deck, opening, phase, isAutoOpening, isPhotoVisible, isPhotoSettled, isZoomed, canContinue, burstRound,
    rootRef, stageRef, finishedFaceRef, continueRef, toggleInspect,
  } = table;
  const [givenUpRounds, setGivenUpRounds] = useState<ReadonlySet<number>>(new Set());
  const {
    roundState, selectedChoiceId, isSubmitting, score, reveal, hasSubmitError, round, roundStartRef,
    handleAnswer, handleGiveUp, handleRetry, handleNext,
  } = useDailyChallengeSession({ data, currentIndex, setCurrentIndex, isPhotoVisible });
  const feedback = useImageFeedback(round?.imageId ?? null);

  const isAnswering = isPhotoVisible && roundState === "answering";
  const isAnswerLocked = isSubmitting || hasSubmitError || selectedChoiceId !== null;

  usePackResult(table, reveal);
  useContinueFocus(table, isLeaving);
  useFrontTap(table, isAnswering && !isAnswerLocked);

  // The rules come before today's pack, once it has landed and the page is uncovered. Not when resuming part-way.
  useEffect(() => {
    if (hasAutoOpenedRules.current || answeredCount > 0 || isCovering) return;
    if (!shouldAutoOpenRules(GameMode.Daily)) {
      hasAutoOpenedRules.current = true;
      return;
    }
    const timer = setTimeout(() => {
      hasAutoOpenedRules.current = true;
      setRulesReplay(false);
      setIsRulesOpen(true);
    }, ENTRANCE_MS);
    return () => clearTimeout(timer);
  }, [answeredCount, isCovering]);

  // If a round is revealed while the ? rules are open, close them so the result shows.
  // Only as it arrives, so the ? still works while the result is up.
  const [seenReveal, setSeenReveal] = useState(reveal);
  if (reveal !== seenReveal) {
    setSeenReveal(reveal);
    if (reveal) setIsRulesOpen(false);
  }

  function handleGiveUpClick() {
    setGivenUpRounds((rounds) => new Set(rounds).add(currentIndex));
    handleGiveUp();
  }

  async function handleContinue() {
    if (!reveal) return;
    if (reveal.isFinal) recordGame(data.date, data.sessionId);
    await table.tuckFront();
    setPastReveals((past) => ({ ...past, [currentIndex]: reveal }));
    handleNext();
  }

  if (roundState === "complete" && reveal) {
    return (
      <DailyCompletionScreen
        sessionId={data.sessionId}
        rounds={data.rounds.map((_, index) => getRoundResult(index) === "correct")}
        totalScore={reveal.totalScore ?? score}
        rank={reveal.rank ?? 1}
        totalPlayers={reveal.totalPlayers ?? 1}
        topPercent={reveal.topPercent ?? 1}
      />
    );
  }

  if (!round) return <ErrorScreen message="Something went wrong." />;

  function getRoundResult(index: number): "correct" | "missed" | "current" | null {
    const pastReveal = index === currentIndex ? reveal : pastReveals[index];
    if (pastReveal) return pastReveal.correct ? "correct" : "missed";
    if (index < answeredCount) return data.roundScores[index] > 0 ? "correct" : "missed";
    return index === currentIndex ? "current" : null;
  }

  return (
    <main ref={rootRef} className={styles.root} style={getFoilStyle(packColor)}>
      <header className={styles.header}>
        <div className={cn(styles.column, "h-full px-3.5 flex items-center justify-between gap-3 text-sm font-bold")}>
          <button type="button" onClick={() => setIsLeaving(true)} className="min-h-11 pr-3 flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" /> Home
          </button>
          <span className="font-extrabold">Daily Challenge</span>
          <div className="flex items-center gap-1">
            <span className="min-w-14 max-w-28 truncate text-right text-white/60">{username}</span>
            <button
              type="button"
              data-rules-button
              onClick={() => {
                setRulesReplay(true);
                setIsRulesOpen(true);
              }}
              aria-label="How Daily Challenge works"
              style={getModeStyle(GameMode.Daily)}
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
              {phase === "sealed" ? OPENING_HINTS[opening] : `${cardCount} cards. Everyone gets the same ${cardCount}.`}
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
                {data.rounds.map((r) => {
                  const result = getRoundResult(r.roundIndex);
                  return <i key={r.roundIndex} className={result ? styles[result] : undefined} />;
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
                durationMs={MODE_CONFIG[GameMode.Daily].timeLimitMs}
                startRef={roundStartRef}
                isRunning={isAnswering && !isAnswerLocked}
              />
              <div className={styles.answerArea}>
                {!isPhotoSettled && <p role="status" className="pt-8 text-center text-white/60">Loading photo</p>}
                {hasSubmitError && <SubmitError onRetry={handleRetry} />}
                {isPhotoVisible && !hasSubmitError && (
                  <AnswerButtons
                    choices={round.distractors}
                    selectedId={selectedChoiceId}
                    correctLabel={reveal?.correctLabel ?? null}
                    isDisabled={isAnswerLocked || reveal !== null}
                    onChoose={handleAnswer}
                  />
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
              cardCount={cardCount}
              date={data.date}
              isAutoOpening={isAutoOpening}
              onOpened={table.handleOpened}
            />
          )}
          {data.rounds.map((r, i) => (
            <PackCard
              key={r.imageId}
              round={r}
              cardNumber={i + 1}
              cardCount={cardCount}
              reveal={i === currentIndex ? reveal : (pastReveals[i] ?? null)}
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
                    onClick={handleGiveUpClick}
                    disabled={isAnswerLocked}
                    className="min-h-12 px-6 text-[15px] font-bold underline underline-offset-4 disabled:opacity-50"
                  >
                    Give Up
                  </button>
                )}
              </div>
            )}
            {canContinue && reveal && (
              <div className="h-[58px] flex items-center gap-3">
                <ImageFeedbackButtons
                  imageRating={feedback.imageRating}
                  imageReported={feedback.imageReported}
                  onRate={feedback.handleRateImage}
                  onReport={feedback.handleReportImage}
                />
                <button ref={continueRef} type="button" onClick={handleContinue} className={CONTROL_BUTTON_CLASS}>
                  {reveal.isFinal ? "See your score" : "Next"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <p role="status" className="sr-only">{reveal && describeResult(reveal)}</p>

      {isRulesOpen && (
        <RulePack
          mode={GameMode.Daily}
          isPast={data.date < new Date().toISOString().slice(0, 10)}
          isReplay={rulesReplay}
          hasPack={false}
          isHidden={isHidden}
          onHiddenChange={(hidden) => {
            setIsHidden(hidden);
            setRulesHidden(GameMode.Daily, hidden);
          }}
          onClose={() => setIsRulesOpen(false)}
        />
      )}

      <AnimatePresence>
        {isLeaving && (
          <LeaveGameDialog
            detail={getLeaveDetail(isAnswering && !isAnswerLocked)}
            onStay={() => setIsLeaving(false)}
            onLeave={() => router.push("/")}
          />
        )}
      </AnimatePresence>
    </main>
  );
}

function describeResult(reveal: DailyChallengeReveal): string {
  if (!reveal.correct) return `Miss. The answer is ${reveal.correctLabel}.`;
  return `Correct. ${reveal.correctLabel}. ${reveal.score.toLocaleString()} points.`;
}

function getLeaveDetail(isClockRunning: boolean): string {
  const saved = "Your answers so far are saved. You can come back and finish the remaining cards.";
  return isClockRunning ? `${saved} The clock is still running.` : saved;
}
