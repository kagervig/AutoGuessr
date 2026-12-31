"use client";
// The Daily Challenge as a pack of trading cards: open the pack, name each car, and send its card to the back of the deck.
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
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
import { loadCardEngine } from "./card-engine";
import { Deck, waitFor } from "./deck";
import { DESIGN_WIDTH, drawCard } from "./draw-card";
import { getTableLayout } from "./layout";
import { playKeyframes, prefersCalmMotion, toMs, wait } from "./motion";
import { OPENING_HINTS, pickOpening } from "./openings";
import { PackCard } from "./PackCard";
import { ENTRANCE_MS, SealedPack } from "./SealedPack";
import styles from "./DailyPack.module.css";

const MISS_PAUSE_MS = 420;
const DRAW_LIMIT_MS = 1500;
const FILL_EASING = "cubic-bezier(.3,.1,.2,1)";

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

  const [deck] = useState(() => new Deck(cardCount, answeredCount, prefersCalmMotion()));
  const [opening] = useState(pickOpening);
  const [phase, setPhase] = useState<"sealed" | "dealing" | "playing">(answeredCount > 0 ? "playing" : "sealed");
  const [isAutoOpening, setIsAutoOpening] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  // The first open is the rule cards before the pack; later opens come from the ? button.
  const [rulesReplay, setRulesReplay] = useState(false);
  const [isHidden, setIsHidden] = useState(() => isRulesHidden(GameMode.Daily));
  const hasAutoOpenedRules = useRef(false);
  const { isCovering } = useGameStart();
  const [currentIndex, setCurrentIndex] = useState(answeredCount);
  const [settledPhotos, setSettledPhotos] = useState<ReadonlySet<number>>(new Set());
  const [pastReveals, setPastReveals] = useState<Record<number, DailyChallengeReveal>>({});

  // Each of these names the round it applies to, so moving to the next round clears them all.
  const [visibleRound, setVisibleRound] = useState<number | null>(null);
  const [zoomedRound, setZoomedRound] = useState<number | null>(null);
  const [burstRound, setBurstRound] = useState<number | null>(null);
  const [finishedRound, setFinishedRound] = useState<number | null>(null);
  const [givenUpRounds, setGivenUpRounds] = useState<ReadonlySet<number>>(new Set());

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const finishedFaceRef = useRef<HTMLDivElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);

  const isPhotoVisible = visibleRound === currentIndex;
  const {
    roundState, selectedChoiceId, isSubmitting, score, reveal, hasSubmitError, round, roundStartRef,
    handleAnswer, handleGiveUp, handleRetry, handleNext,
  } = useDailyChallengeSession({ data, currentIndex, setCurrentIndex, isPhotoVisible });
  const feedback = useImageFeedback(round?.imageId ?? null);

  const isAnswering = isPhotoVisible && roundState === "answering";
  const isAnswerLocked = isSubmitting || hasSubmitError || selectedChoiceId !== null;
  const isZoomed = zoomedRound === currentIndex;
  const canContinue = finishedRound === currentIndex;
  const isPhotoSettled = settledPhotos.has(currentIndex);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage) return;

    function applyLayout() {
      if (!root || !stage?.clientWidth) return;
      deck.setLayout(getTableLayout(stage.clientWidth, stage.clientHeight, cardCount));
      setLayoutVariables(root, deck);
    }
    setLayoutVariables(root, deck);
    applyLayout();
    const observer = new ResizeObserver(applyLayout);
    observer.observe(stage);
    return () => {
      observer.disconnect();
      deck.dispose();
    };
  }, [deck, cardCount]);

  useEffect(() => {
    loadCardEngine().catch(reportDrawingError);
  }, []);

  useEffect(() => {
    if (phase !== "dealing") return;
    let isLive = true;
    async function deal() {
      await deck.fan();
      if (!isLive) return;
      await waitFor("fanStays", deck.isCalm);
      if (!isLive) return;
      await deck.gather();
      if (isLive) setPhase("playing");
    }
    deal();
    return () => { isLive = false; };
  }, [deck, phase]);

  useEffect(() => {
    if (phase !== "playing" || !isPhotoSettled) return;
    let isLive = true;
    deck.flipFront().then(() => { if (isLive) setVisibleRound(currentIndex); });
    return () => { isLive = false; };
  }, [deck, phase, currentIndex, isPhotoSettled]);

  // Runs before the browser paints, so the finished card is never seen before it fills in.
  useLayoutEffect(() => {
    if (!reveal) return;
    let isLive = true;
    async function showResult(isCorrect: boolean) {
      if (isCorrect) await showFinishedCard(() => isLive);
      else await showMiss();
      if (isLive) setFinishedRound(currentIndex);
    }
    async function showMiss() {
      setZoomedRound(null);
      deck.setZoomed(false);
      deck.shakeFront();
      await wait(MISS_PAUSE_MS);
    }
    async function showFinishedCard(isStillLive: () => boolean) {
      setBurstRound(currentIndex);
      const face = finishedFaceRef.current;
      if (face) {
        face.style.visibility = "hidden";
        await showDesign(face);
        face.style.visibility = "";
        if (!isStillLive()) return;
        await playFill(face, deck.isCalm);
      }
      if (!isStillLive()) return;
      await waitFor("beat", deck.isCalm);
      if (!isStillLive()) return;
      setBurstRound(null);
      setZoomedRound(currentIndex);
      deck.presentFront();
    }
    // Without a design, or when one takes too long, the plain finished card stays.
    async function showDesign(face: HTMLElement) {
      const host = face.querySelector<HTMLElement>("[data-design]");
      const photo = face.querySelector("img");
      if (!host || !photo || !reveal?.vehicle) return;
      const drawing = drawCard(host, { vehicle: reveal.vehicle, photo, cardNumber: currentIndex + 1, cardCount })
        .catch(reportDrawingError);
      const card = await Promise.race([drawing, wait(DRAW_LIMIT_MS)]);
      if (!card) return;
      face.dataset.drawn = "";
      deck.lightCard(currentIndex, ({ x, y, strength }) => card.target(x / 100 - 0.5, y / 100 - 0.5, strength));
    }
    showResult(reveal.correct);
    return () => { isLive = false; };
  }, [deck, reveal, currentIndex, cardCount]);

  useEffect(() => {
    if (canContinue && !isLeaving) continueRef.current?.focus({ preventScroll: true });
  }, [canContinue, isLeaving]);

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

  function toggleInspect() {
    setZoomedRound(isZoomed ? null : currentIndex);
    deck.setZoomed(!isZoomed);
  }

  const handleFrontTap = useEffectEvent(() => {
    if (isAnswering && !isAnswerLocked) toggleInspect();
  });
  useEffect(() => deck.onFrontTap(() => handleFrontTap()), [deck]);

  function handlePhotoSettled(index: number) {
    setSettledPhotos((settled) => (settled.has(index) ? settled : new Set(settled).add(index)));
  }

  function handleGiveUpClick() {
    setGivenUpRounds((rounds) => new Set(rounds).add(currentIndex));
    handleGiveUp();
  }

  async function handleContinue() {
    if (!reveal) return;
    setFinishedRound(null);
    setZoomedRound(null);
    if (reveal.isFinal) recordGame(data.date, data.sessionId);
    await deck.tuckFront();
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
                onClick={() => setIsAutoOpening(true)}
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
              onOpened={() => setPhase("dealing")}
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
              onPhotoSettled={() => handlePhotoSettled(i)}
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

const CONTROL_BUTTON_CLASS =
  "flex-1 min-h-[50px] rounded-[10px] bg-primary-strong px-4 text-[17px] font-extrabold text-white active:translate-y-0.5";

function setLayoutVariables(root: HTMLElement, deck: Deck) {
  const { cardWidth, wrapper } = deck.layout;
  root.style.setProperty("--card-width", `${cardWidth}px`);
  root.style.setProperty("--design-scale", String(cardWidth / DESIGN_WIDTH));
  root.style.setProperty("--wrapper-width", `${wrapper.width}px`);
  root.style.setProperty("--wrapper-height", `${wrapper.height}px`);
  root.style.setProperty("--wrapper-y", `${wrapper.y}px`);
}

function reportDrawingError(error: unknown) {
  console.warn("[DailyPack] Couldn't draw a finished card, so the plain one is used.", error);
}

function playFill(face: HTMLElement, isCalm: boolean): Promise<void> {
  const frames = isCalm
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ clipPath: "circle(0% at 50% 36%)" }, { clipPath: "circle(92% at 50% 36%)" }];
  return playKeyframes(face, frames, { ms: toMs("fill", isCalm), easing: FILL_EASING });
}

function describeResult(reveal: DailyChallengeReveal): string {
  if (!reveal.correct) return `Miss. The answer is ${reveal.correctLabel}.`;
  return `Correct. ${reveal.correctLabel}. ${reveal.score.toLocaleString()} points.`;
}

function getLeaveDetail(isClockRunning: boolean): string {
  const saved = "Your answers so far are saved. You can come back and finish the remaining cards.";
  return isClockRunning ? `${saved} The clock is still running.` : saved;
}
