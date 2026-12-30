"use client";
// A round's result: both cards, with the two numbers side by side.
import { useEffect, useRef } from "react";
import { useImageFeedback } from "@/app/_hooks/useImageFeedback";
import type { HandCard, PlayedRound } from "@/app/lib/battle-match";
import { HAND_SIZE } from "@/app/lib/battle-rules";
import { formatStat, STAT_TEXT } from "@/app/lib/battle-stats";
import { SteeringWheel } from "../DailyPack/SteeringWheel";
import { DeckCard } from "../Deck/DeckCard";
import { RESULT_TEXT } from "./battle-text";
import { ResultIcon } from "./ResultIcon";
import styles from "./Battle.module.css";

/** So the smaller of two very different numbers still shows a bar. */
const SHORTEST_BAR = 0.015;

interface Props {
  round: PlayedRound;
  hand: HandCard[];
  isLast: boolean;
  onNext: () => void;
}

export function RoundReveal({ round, hand, isLast, onNext }: Props) {
  const { sequence, carId, stat, call, result, rival } = round;
  const nextRef = useRef<HTMLButtonElement>(null);
  const { imageReported, handleReportImage } = useImageFeedback(rival.imageId);
  const mine = hand.find((card) => card.carId === carId);

  useEffect(() => nextRef.current?.focus({ preventScroll: true }), []);

  if (!mine) return null;
  const { make, model, year } = rival.card.vehicle;
  const value = mine.stats[stat];
  const largest = Math.max(value, rival.value) || 1;
  const cardProps = { cardNumber: sequence + 1, cardCount: HAND_SIZE };
  return (
    <div className={styles.reveal}>
      <div className={styles.faceOff}>
        <figure>
          <DeckCard card={mine.card} {...cardProps} />
          <figcaption>Yours</figcaption>
        </figure>
        <figure>
          <div className={styles.turning}>
            <DeckCard card={rival.card} {...cardProps} />
            <div className={styles.cardBack} aria-hidden="true"><SteeringWheel /></div>
          </div>
          <figcaption>{make} {model}, {year}</figcaption>
        </figure>
      </div>
      <section aria-label="Result" className={styles.verdict} data-result={result}>
        <h1><ResultIcon result={result} /> {RESULT_TEXT[result].verdict}</h1>
        <p>
          {STAT_TEXT[stat].name}. You called {call}: {STAT_TEXT[stat][call]}.
          {result === "draw" && " It's the same number, so nobody wins."}
        </p>
        <dl>
          <Bar label="Yours" text={formatStat(stat, value)} share={value / largest} isMine />
          <Bar label={`${make} ${model}`} text={formatStat(stat, rival.value)} share={rival.value / largest} />
        </dl>
        <button ref={nextRef} type="button" onClick={onNext} className={styles.start}>
          {isLast ? "See the result" : "Next round"}
        </button>
        <button type="button" onClick={handleReportImage} disabled={imageReported} className={styles.quietLink}>
          {imageReported ? "Reported. Thank you." : "Wrong car in the photo? Report it"}
        </button>
      </section>
    </div>
  );
}

function Bar({ label, text, share, isMine = false }: { label: string; text: string; share: number; isMine?: boolean }) {
  return (
    <div data-mine={isMine} style={{ "--share": Math.max(SHORTEST_BAR, share) } as React.CSSProperties}>
      <dt>{label}</dt>
      <dd>{text}</dd>
    </div>
  );
}
