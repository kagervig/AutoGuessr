"use client";
// A round's result: both cars, their two numbers as bars, and who won.
import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { useImageFeedback } from "@/app/_hooks/useImageFeedback";
import type { HandCard, PlayedRound } from "@/app/lib/battle-match";
import { HAND_SIZE } from "@/app/lib/battle-rules";
import { formatStat, STAT_TEXT } from "@/app/lib/battle-stats";
import { ROUND_IMAGE_SIZES } from "@/app/lib/round-image";
import { CardBack } from "../DailyPack/CardBack";
import { DeckCard } from "../Deck/DeckCard";
import { explainRound, RESULT_TEXT } from "./battle-text";
import { CarPhoto } from "./CarPhoto";
import { ResultIcon } from "./ResultIcon";
import { STAT_ICONS } from "./stat-icons";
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
  const { sequence, carId, stat, result, rival } = round;
  const nextRef = useRef<HTMLButtonElement>(null);
  const { imageReported, handleReportImage } = useImageFeedback(rival.imageId);
  const place = hand.findIndex((card) => card.carId === carId);
  const mine = hand[place];

  useEffect(() => nextRef.current?.focus({ preventScroll: true }), []);

  if (!mine) return null;
  const Icon = STAT_ICONS[stat];
  const value = mine.stats[stat];
  const largest = Math.max(value, rival.value) || 1;
  const model = mine.card.vehicle.model;
  return (
    <div className={styles.reveal}>
      <div className={styles.faces}>
        <Face card={mine.card} isMine />
        <Face card={rival.card} />
      </div>
      <section aria-label="Result" className={styles.verdict} data-result={result}>
        <div className={styles.race}>
          <p><Icon aria-hidden="true" /> {STAT_TEXT[stat].name}</p>
          <dl>
            <Bar label={model} text={formatStat(stat, value)} share={value / largest} isMine />
            <Bar label={rival.card.vehicle.model} text={formatStat(stat, rival.value)} share={rival.value / largest} />
          </dl>
        </div>
        <div className={styles.verdictBand}>
          <h1><ResultIcon result={result} /> {RESULT_TEXT[result].verdict}</h1>
          <p>{explainRound(round, model, value)}</p>
        </div>
      </section>
      <div className={styles.pair}>
        <DeckCard card={mine.card} cardNumber={place + 1} cardCount={HAND_SIZE} />
        <div className={styles.turning}>
          <DeckCard card={rival.card} cardNumber={sequence + 1} cardCount={HAND_SIZE} />
          <div className={styles.cardBack} aria-hidden="true"><CardBack /></div>
        </div>
      </div>
      <div className={styles.next}>
        <button ref={nextRef} type="button" onClick={onNext} className={styles.start}>
          {isLast ? "See the result" : "Next round"} <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" onClick={handleReportImage} disabled={imageReported} className={styles.quietLink}>
          {imageReported ? "Reported. Thank you." : "Wrong car in the photo? Report it"}
        </button>
      </div>
    </div>
  );
}

function Face({ card: { vehicle, imageUrl }, isMine = false }: { card: HandCard["card"]; isMine?: boolean }) {
  return (
    <div data-mine={isMine}>
      <CarPhoto url={imageUrl} sizes={ROUND_IMAGE_SIZES} />
      <p>{vehicle.make}, {vehicle.year} <b>{vehicle.model}</b></p>
    </div>
  );
}

function Bar({ label, text, share, isMine = false }: { label: string; text: string; share: number; isMine?: boolean }) {
  return (
    <div data-mine={isMine}>
      <dt>{label}</dt>
      <dd>
        <b>{text}</b>
        <i aria-hidden="true"><i style={{ "--share": Math.max(SHORTEST_BAR, share) } as React.CSSProperties} /></i>
      </dd>
    </div>
  );
}
