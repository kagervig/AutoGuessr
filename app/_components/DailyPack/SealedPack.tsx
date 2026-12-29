"use client";
// The sealed silver pack around the cards, opened by one of the gestures in openings.ts.
import { useEffect, useEffectEvent, useRef } from "react";
import type { Deck } from "./deck";
import { playKeyframes } from "./motion";
import { startOpening } from "./openings";
import type { Opening, OpeningName } from "./openings";
import { SteeringWheel } from "./SteeringWheel";
import styles from "./DailyPack.module.css";

const ENTRANCE_MS = 520;
const ENTRANCE_EASING = "cubic-bezier(.3,1.5,.5,1)";

interface Props {
  deck: Deck;
  opening: OpeningName;
  cardCount: number;
  dateLabel: string;
  isAutoOpening: boolean;
  onOpened: () => void;
}

export function SealedPack({ deck, opening, cardCount, dateLabel, isAutoOpening, onOpened }: Props) {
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

  useEffect(() => {
    if (isAutoOpening) openingRef.current?.autoOpen();
  }, [isAutoOpening]);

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
        onPointerMove={handlePointerMove}
      >
        <div ref={printRef} className={styles.print}>
          <i className={styles.crimp} />
          <i className={styles.crimp} />
          <div className={styles.label}>
            <SteeringWheel />
            <b>AutoGuessr</b>
            <span>Daily pack, {cardCount} cards</span>
            <em>{dateLabel}</em>
          </div>
        </div>
      </div>
    </>
  );
}
