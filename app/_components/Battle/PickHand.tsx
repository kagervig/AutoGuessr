"use client";
// Choosing the five cards to play with. Each shows what it's best at, because a stat works once a match.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { MatchCard } from "@/app/lib/battle-match";
import { type BattleMode, getBestStat, HAND_SIZE, pickHand } from "@/app/lib/battle-rules";
import { STAT_TEXT } from "@/app/lib/battle-stats";
import { DeckCard } from "../Deck/DeckCard";
import { releaseDesigns } from "../Deck/designs";
import { MODE_TEXT } from "./battle-text";
import styles from "./Battle.module.css";

/** Drawn designs take a lot of memory, and a deck can have hundreds of cards. */
const MAX_DESIGNS = 24;
const START_ERROR = "The match didn't start. Try again.";

interface Props {
  cars: MatchCard[];
  mode: BattleMode;
  initialCarIds: string[];
  onChangeMode: () => void;
}

export function PickHand({ cars, mode, initialCarIds, onChangeMode }: Props) {
  const router = useRouter();
  const startRef = useRef<HTMLButtonElement>(null);
  const [chosenIds, setChosenIds] = useState(() => initialCarIds.filter((id) => cars.some((car) => car.id === id)));
  const [isStarting, setIsStarting] = useState(false);
  const [hasError, setHasError] = useState(false);
  const isFull = chosenIds.length === HAND_SIZE;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  function handleToggle(id: string) {
    setChosenIds((ids) => (ids.includes(id) ? ids.filter((chosen) => chosen !== id) : [...ids, id]));
  }

  function handlePickForMe() {
    setChosenIds(pickHand(cars).map(({ id }) => id));
    startRef.current?.focus({ preventScroll: true });
  }

  async function handleStart() {
    setIsStarting(true);
    setHasError(false);
    try {
      const res = await fetch("/api/battle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, carIds: chosenIds }),
      });
      if (!res.ok) throw new Error(`Starting a match failed with ${res.status}`);
      const { id }: { id: string } = await res.json();
      router.push(`/battle/${id}`);
    } catch {
      setHasError(true);
      setIsStarting(false);
    }
  }

  return (
    <main className={styles.pick}>
      <header>
        <h1>Pick five cards</h1>
        <p>
          <span>{`${MODE_TEXT[mode].name} match. Each stat works once, so mix what they're best at.`}</span>
          <button type="button" onClick={onChangeMode} className={styles.quietLink}>Change mode</button>
        </p>
      </header>
      <ul className={styles.grid}>
        {cars.map((car, i) => (
          <PickableCard
            key={car.id}
            car={car}
            cardNumber={i + 1}
            cardCount={cars.length}
            place={chosenIds.indexOf(car.id) + 1}
            isDisabled={isStarting || (isFull && !chosenIds.includes(car.id))}
            onToggle={() => handleToggle(car.id)}
          />
        ))}
      </ul>
      <footer className={styles.pickFooter}>
        <p role="alert">{hasError && START_ERROR}</p>
        <button type="button" onClick={handlePickForMe} disabled={isStarting} className={styles.quietLink}>Pick for me</button>
        {/* It stays focusable, so "Pick for me" can move there before the hand is full. */}
        <button
          ref={startRef}
          type="button"
          aria-disabled={!isFull || isStarting}
          onClick={() => isFull && !isStarting && handleStart()}
          className={styles.start}
        >
          {isStarting ? "Starting" : isFull ? "Start match" : `${chosenIds.length} of ${HAND_SIZE} picked`}
        </button>
      </footer>
    </main>
  );
}

interface PickableCardProps {
  car: MatchCard;
  cardNumber: number;
  cardCount: number;
  /** Where the card comes in the hand, or 0 when it isn't in it. */
  place: number;
  isDisabled: boolean;
  onToggle: () => void;
}

function PickableCard({ car, cardNumber, cardCount, place, isDisabled, onToggle }: PickableCardProps) {
  const itemRef = useRef<HTMLLIElement>(null);
  const [isNear, setIsNear] = useState(false);
  const { make, model, year } = car.card.vehicle;
  const best = getBestStat(car);

  useEffect(() => {
    if (!itemRef.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      setIsNear(entry.isIntersecting);
      if (!entry.isIntersecting) releaseDesigns(MAX_DESIGNS);
    });
    observer.observe(itemRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <li ref={itemRef}>
      <button
        type="button"
        aria-pressed={place > 0}
        aria-label={`${make} ${model}, ${year}${best ? `. Best at ${describeBest(best)}` : ""}`}
        disabled={isDisabled}
        onClick={onToggle}
      >
        {place > 0 && <span className={styles.place}>{place}</span>}
        <DeckCard card={car.card} cardNumber={cardNumber} cardCount={cardCount} isPlain={!isNear} />
        {best && <span className={styles.best}><b>{STAT_TEXT[best.stat].name}</b> {STAT_TEXT[best.stat][best.call]}</span>}
      </button>
    </li>
  );
}

function describeBest({ stat, call }: NonNullable<ReturnType<typeof getBestStat>>): string {
  return `${STAT_TEXT[stat].name}: ${STAT_TEXT[stat][call]}`;
}
