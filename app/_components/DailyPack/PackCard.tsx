"use client";
// One trading card: its back, the mystery photo, and the finished card once the car is identified.
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { DailyChallengeRound } from "@/app/_hooks/useDailyChallengeLoader";
import type { DailyChallengeReveal } from "@/app/_hooks/useDailyChallengeSession";

import { DAILY_DISCOVERY_BONUS, DAILY_HARDCORE_BONUS, DAILY_RARE_FIND_BONUS } from "@/app/lib/constants";
import { cn } from "@/app/lib/utils";
import { CardBack } from "./CardBack";
import { CardPhoto, FinishedFace, type PhotoCover } from "./FinishedFace";
import { SteeringWheel } from "./SteeringWheel";
import styles from "./DailyPack.module.css";

const BONUS_LABELS: Record<string, string> = {
  hardcore: "Hardcore image",
  cotd: "Car of the Day",
  rareFind: "Rare find",
};

/** What a card needs to know once its round is answered. */
export type PackCardReveal = Pick<
  DailyChallengeReveal,
  "correct" | "vehicle" | "correctLabel" | "guessedLabel" | "score" | "bonusesEarned"
>;

interface Props {
  round: Pick<DailyChallengeRound, "imageUrl"> & { bonusFlags?: DailyChallengeRound["bonusFlags"] };
  /** Shown in the card's corner when it has no bonus to show. */
  tag?: string;
  cover?: PhotoCover;
  setName?: string;
  cardNumber: number;
  cardCount: number;
  /** Set once the round has been answered. */
  reveal: PackCardReveal | null;
  hasGivenUp: boolean;
  /** On top of the deck with its photo showing. */
  isFront: boolean;
  isBurstVisible: boolean;
  /** Set while a tap lifts the card for a closer look. */
  onInspect: (() => void) | null;
  /** Hands the element to the deck, which moves it. */
  attach: (element: HTMLElement) => () => void;
  finishedFaceRef?: React.Ref<HTMLDivElement>;
  onPhotoSettled: () => void;
}

export function PackCard({
  round, cardNumber, cardCount, reveal, hasGivenUp, isFront, isBurstVisible, onInspect, attach, finishedFaceRef,
  onPhotoSettled, tag, cover, setName,
}: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const attachCard = useEffectEvent(attach);

  useLayoutEffect(() => {
    if (cardRef.current) return attachCard(cardRef.current);
  }, []);

  function handleKeyDown(event: React.KeyboardEvent) {
    if (!onInspect || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onInspect();
  }

  const inspectProps = onInspect && {
    role: "button",
    tabIndex: 0,
    "aria-label": `Photo on card ${cardNumber} of ${cardCount}. Look closer`,
    onKeyDown: handleKeyDown,
  };

  return (
    <div ref={cardRef} data-front={isFront} aria-hidden={!isFront} className={styles.card} {...inspectProps}>
      <div className={styles.back} aria-hidden="true">
        <CardBack />
      </div>
      <div className={styles.front}>
        <div className={cn(styles.mystery, reveal && !reveal.correct && styles.missed)}>
          <header>
            <b>Card {cardNumber} of {cardCount}</b>
            {round.bonusFlags ? <BonusBadge flags={round.bonusFlags} /> : tag && <span>{tag}</span>}
          </header>
          <CardPhoto url={round.imageUrl} alt={`The car on card ${cardNumber}`} onSettled={onPhotoSettled} cover={reveal ? undefined : cover} />
          <div className={styles.lower}>
            {reveal && !reveal.correct ? (
              <Answer reveal={reveal} hasGivenUp={hasGivenUp} />
            ) : (
              <>
                <p>Which car is this?</p>
                <SteeringWheel />
              </>
            )}
          </div>
        </div>
        {reveal?.correct && (
          <FinishedFace
            faceRef={finishedFaceRef}
            vehicle={reveal.vehicle}
            label={reveal.correctLabel}
            imageUrl={round.imageUrl}
            cardNumber={cardNumber}
            cardCount={cardCount}
            setName={setName}
          />
        )}
      </div>
      <AnimatePresence>
        {isBurstVisible && reveal && <PointsBurst reveal={reveal} />}
      </AnimatePresence>
    </div>
  );
}

function BonusBadge({ flags }: { flags: NonNullable<Props["round"]["bonusFlags"]> }) {
  const bonuses = [
    flags.isHardcore && { label: BONUS_LABELS.hardcore, points: DAILY_HARDCORE_BONUS },
    flags.isCotd && { label: BONUS_LABELS.cotd, points: DAILY_DISCOVERY_BONUS },
    flags.isRareFind && { label: BONUS_LABELS.rareFind, points: DAILY_RARE_FIND_BONUS },
  ].filter((bonus) => bonus !== false);
  if (bonuses.length === 0) return null;
  const points = bonuses.reduce((sum, bonus) => sum + bonus.points, 0);
  const label = bonuses.length === 1 ? bonuses[0].label : `${bonuses.length} bonuses`;
  return <span>{label} +{points.toLocaleString()}</span>;
}

function Answer({ reveal, hasGivenUp }: { reveal: PackCardReveal; hasGivenUp: boolean }) {
  const reason = hasGivenUp ? "You gave up" : "Out of time";
  return (
    <>
      <p>The answer</p>
      <b>{reveal.correctLabel}</b>
      <em>{reveal.guessedLabel ? `You said ${reveal.guessedLabel}` : reason}</em>
    </>
  );
}

function PointsBurst({ reveal }: { reveal: PackCardReveal }) {
  const bonuses = reveal.bonusesEarned.map(({ type }) => BONUS_LABELS[type]).filter(Boolean);
  return (
    <motion.div
      aria-hidden="true"
      className={styles.burst}
      initial={{ scale: 3, rotate: 30, opacity: 0 }}
      animate={{ scale: 1, rotate: -12, opacity: 1 }}
      exit={{ scale: 0.2, rotate: 20, x: 20, y: -150, opacity: 0 }}
      transition={{ duration: 0.34, ease: "easeOut" }}
    >
      <b>+{reveal.score.toLocaleString()}</b>
      {bonuses.length > 0 && <small>with {bonuses.join(" and ")}</small>}
    </motion.div>
  );
}
