"use client";
// One trading card: its patterned back, the mystery photo, and the finished card once the car is identified.
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import type { DailyChallengeRound } from "@/app/_hooks/useDailyChallengeLoader";
import type { CardVehicle, DailyChallengeReveal } from "@/app/_hooks/useDailyChallengeSession";
import { DAILY_DISCOVERY_BONUS, DAILY_HARDCORE_BONUS, DAILY_RARE_FIND_BONUS, RARITIES } from "@/app/lib/constants";
import { ROUND_IMAGE_SIZES, roundImageLoader } from "@/app/lib/round-image";
import { cn } from "@/app/lib/utils";
import { SteeringWheel } from "./SteeringWheel";
import styles from "./DailyPack.module.css";

const BONUS_LABELS: Record<string, string> = {
  hardcore: "Hardcore image",
  cotd: "Car of the Day",
  rareFind: "Rare find",
};

const RARITY_LABELS: Record<CardVehicle["rarity"], string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  ultra_rare: "Ultra rare",
};

interface Props {
  round: DailyChallengeRound;
  cardNumber: number;
  cardCount: number;
  /** Set once the round has been answered. */
  reveal: DailyChallengeReveal | null;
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
  onPhotoSettled,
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
        <SteeringWheel />
      </div>
      <div className={styles.front}>
        <div className={cn(styles.mystery, reveal && !reveal.correct && styles.missed)}>
          <header>
            <b>Card {cardNumber} of {cardCount}</b>
            <BonusBadge flags={round.bonusFlags} />
          </header>
          <Photo url={round.imageUrl} alt={`The car on card ${cardNumber}`} onSettled={onPhotoSettled} />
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
            reveal={reveal}
            imageUrl={round.imageUrl}
            cardNumber={cardNumber}
            cardCount={cardCount}
          />
        )}
      </div>
      <AnimatePresence>
        {isBurstVisible && reveal && <PointsBurst reveal={reveal} />}
      </AnimatePresence>
    </div>
  );
}

function Photo({ url, alt, onSettled }: { url: string; alt: string; onSettled?: () => void }) {
  return (
    <div className={styles.photo}>
      <Image
        loader={roundImageLoader}
        src={url}
        alt={alt}
        fill
        loading="eager"
        sizes={ROUND_IMAGE_SIZES}
        className="object-cover"
        draggable={false}
        onLoad={onSettled}
        onError={onSettled}
      />
    </div>
  );
}

function BonusBadge({ flags }: { flags: DailyChallengeRound["bonusFlags"] }) {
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

function Answer({ reveal, hasGivenUp }: { reveal: DailyChallengeReveal; hasGivenUp: boolean }) {
  const reason = hasGivenUp ? "You gave up" : "Out of time";
  return (
    <>
      <p>The answer</p>
      <b>{reveal.correctLabel}</b>
      <em>{reveal.guessedLabel ? `You said ${reveal.guessedLabel}` : reason}</em>
    </>
  );
}

interface FinishedFaceProps {
  faceRef?: React.Ref<HTMLDivElement>;
  reveal: DailyChallengeReveal;
  imageUrl: string;
  cardNumber: number;
  cardCount: number;
}

function FinishedFace({ faceRef, reveal, imageUrl, cardNumber, cardCount }: FinishedFaceProps) {
  const { vehicle, correctLabel } = reveal;
  return (
    <div ref={faceRef} className={styles.finished} data-rarity={vehicle?.rarity ?? "common"}>
      <header>
        <b>{vehicle?.make ?? correctLabel}</b>
        {vehicle && <span>{vehicle.year}</span>}
      </header>
      <Photo url={imageUrl} alt={correctLabel} />
      {vehicle && (
        <div className={styles.lower}>
          <b>{vehicle.model}</b>
          <dl>
            <div>
              <dt>From</dt>
              <dd>{vehicle.countryOfOrigin}</dd>
            </div>
            <div>
              <dt>Rarity</dt>
              <dd>
                {RARITY_LABELS[vehicle.rarity]}
                <span className={styles.pips} aria-hidden="true">
                  {RARITIES.map((rarity, i) => (
                    <i key={rarity} data-on={i <= RARITIES.indexOf(vehicle.rarity)} />
                  ))}
                </span>
              </dd>
            </div>
          </dl>
        </div>
      )}
      <footer>
        <span>AutoGuessr Daily Pack</span>
        <span>{cardNumber}/{cardCount}</span>
      </footer>
      <i className={styles.glare} />
      <div className={styles.design} data-design />
    </div>
  );
}

function PointsBurst({ reveal }: { reveal: DailyChallengeReveal }) {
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
