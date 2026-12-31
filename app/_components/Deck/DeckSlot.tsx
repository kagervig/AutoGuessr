"use client";
// A car's newest card in its pocket, on top of any other versions. Dragging lifts it out until it is let go, and a tap opens it.
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { DeckPocket } from "@/app/lib/deck-book";
import type { LiveCard } from "../DailyPack/card-engine";
import { createFreeCard } from "../DailyPack/free-card";
import { prefersCalmMotion } from "../DailyPack/motion";
import { cn } from "@/app/lib/utils";
import { DeckCard } from "./DeckCard";
import { toEarnedCard } from "./deck-cards";
import styles from "./Deck.module.css";

const SETTLE_MS = 650;

interface Props {
  pocket: DeckPocket;
  total: number;
  /** Cards that are out of their pockets. */
  awayIds: ReadonlySet<string>;
  isUsable: boolean;
  onOpen: (slot: HTMLElement) => void;
}

export function DeckSlot({ pocket: { car, number }, total, awayIds, isUsable, onOpen }: Props) {
  const slotRef = useRef<HTMLButtonElement>(null);
  const liftedRef = useRef<HTMLDivElement>(null);
  const drawnRef = useRef<LiveCard | null>(null);
  const [isLifted, setIsLifted] = useState(false);
  const inPocket = car.cards.filter(({ id }) => !awayIds.has(id));
  const top = inPocket.at(0);
  const versions = car.versionCount > 1 && inPocket.length > 0 ? `${inPocket.length} of ${car.versionCount}` : null;
  const canUse = useEffectEvent(() => isUsable && top !== undefined);
  const open = useEffectEvent(() => { if (slotRef.current) onOpen(slotRef.current); });

  useLayoutEffect(() => {
    if (!liftedRef.current) return;
    let settling: ReturnType<typeof setTimeout>;
    const card = createFreeCard(liftedRef.current, {
      isCalm: prefersCalmMotion(),
      canDrag: () => canUse(),
      getRoom: () => ({ x: window.innerWidth, y: window.innerHeight }),
      onPaint: (_, { x, y, strength }) => drawnRef.current?.target(x / 100 - 0.5, y / 100 - 0.5, strength),
      onPickUp: () => {
        clearTimeout(settling);
        setIsLifted(true);
      },
      // It stays above the other cards until it is back in its pocket.
      onDrop: () => { settling = setTimeout(() => setIsLifted(false), SETTLE_MS); },
      onTap: () => open(),
    });
    return () => {
      clearTimeout(settling);
      card.dispose();
    };
  }, []);

  // A mouse or finger reaches the card through its drag handler. This is for the keyboard and screen readers.
  function handleClick(event: React.MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0 && isUsable) onOpen(event.currentTarget);
  }

  return (
    <button
      ref={slotRef}
      type="button"
      data-car={car.id}
      aria-label={`${car.make} ${car.model}, ${car.year}. ${versions ? `${versions} versions. ` : ""}Open card`}
      onClick={handleClick}
      className={cn(styles.slot, isLifted && styles.lifted)}
      data-stacked={inPocket.length > 1}
    >
      <div ref={liftedRef} className={styles.slotCard}>
        {top && (
          <DeckCard
            key={top.id}
            card={toEarnedCard(car, top)}
            cardNumber={number}
            cardCount={total}
            onDrawn={(drawn) => { drawnRef.current = drawn; }}
          />
        )}
      </div>
      {versions && <span className={styles.versions}>{versions}</span>}
    </button>
  );
}
