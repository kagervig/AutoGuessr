"use client";
// A newly kept card on its way from the middle of the screen to its pocket.
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { createFreeCard, type FreeCard } from "../DailyPack/free-card";
import { prefersCalmMotion } from "../DailyPack/motion";
import { DeckCard } from "./DeckCard";
import { toEarnedCard, type PocketCard } from "./deck-cards";
import { getKeptPose } from "./pick-layout";
import styles from "./Deck.module.css";

const NO_ROOM_LIMIT = { x: Infinity, y: Infinity };

interface Props {
  card: PocketCard;
  total: number;
  /** This card's place among the ones arriving. */
  index: number;
  count: number;
  onReady: (card: FreeCard, element: HTMLElement) => void;
}

export function ArrivingCard({ card: { pocket, version }, total, index, count, onReady }: Props) {
  const elementRef = useRef<HTMLDivElement>(null);
  const handleReady = useEffectEvent(onReady);

  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const card = createFreeCard(element, {
      isCalm: prefersCalmMotion(),
      start: getKeptPose(index, count, window.innerWidth, element.offsetWidth),
      canDrag: () => false,
      getRoom: () => NO_ROOM_LIMIT,
    });
    handleReady(card, element);
    return card.dispose;
  }, [index, count]);

  return (
    <div ref={elementRef} className={styles.arriving} aria-hidden="true">
      <DeckCard card={toEarnedCard(pocket.car, version)} cardNumber={pocket.number} cardCount={total} />
    </div>
  );
}
