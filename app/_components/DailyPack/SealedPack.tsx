"use client";
// The sealed foil pack around the cards, which opens with one press.
import { useEffect, useEffectEvent, useRef } from "react";
import type { Deck } from "./deck";
import { playKeyframes } from "./motion";
import { startOpening } from "./openings";
import type { Opening, OpeningName } from "./openings";
import { PackFront } from "./PackFront";
import styles from "./DailyPack.module.css";

export const ENTRANCE_MS = 520;
const ENTRANCE_EASING = "cubic-bezier(.3,1.5,.5,1)";

interface Props {
  deck: Deck;
  opening: OpeningName;
  name?: string;
  cardCount: number;
  /** The day as YYYY-MM-DD, for a pack that belongs to one. */
  date?: string;
  onOpened: () => void;
}

export function SealedPack({ deck, opening, name, cardCount, date, onOpened }: Props) {
  const frontRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const openingRef = useRef<Opening | null>(null);
  const handleOpened = useEffectEvent(onOpened);

  useEffect(() => {
    const front = frontRef.current;
    const print = printRef.current;
    const back = backRef.current;
    if (!front || !print || !back) return;

    let isLive = true;
    const started = startOpening(opening, { front, print, back }, deck);
    openingRef.current = started;
    started.finished.then(() => { if (isLive) handleOpened(); });

    const entrance = deck.isCalm
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ transform: "translateY(70px) rotate(-4deg)", opacity: 0 }, { transform: "none", opacity: 1 }];
    [front, back].forEach((side) => playKeyframes(side, entrance, { ms: ENTRANCE_MS, easing: ENTRANCE_EASING }));
    // The cards wait inside, unseen, until the wrapper is in place around them.
    deck.elements.forEach((card) =>
      playKeyframes(card, [{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }], { ms: ENTRANCE_MS }),
    );

    return () => {
      isLive = false;
      started.dispose();
    };
  }, [deck, opening]);

  function open() {
    openingRef.current?.open();
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    open();
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--light-x", `${((event.clientX - box.left) / box.width) * 100}%`);
    event.currentTarget.style.setProperty("--light-y", `${((event.clientY - box.top) / box.height) * 100}%`);
  }

  return (
    <>
      <div ref={backRef} className={`${styles.wrapper} ${styles.wrapperBack}`} aria-hidden="true">
        <i className={styles.crimp} />
        <i className={styles.crimp} />
      </div>
      <div
        ref={frontRef}
        className={`${styles.wrapper} ${styles.wrapperFront}`}
        role="button"
        tabIndex={0}
        aria-label="Open the pack"
        onClick={open}
        onKeyDown={handleKeyDown}
        onPointerMove={handlePointerMove}
      >
        <PackFront ref={printRef} name={name} cardCount={cardCount} date={date} />
      </div>
    </>
  );
}
