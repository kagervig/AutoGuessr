"use client";
// A card taken out of the binder and held up to look at. It can be dragged, and flicked round to see its back.
import { useEffectEvent, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@/app/components/ui/Dialog";
import type { DeckPocket } from "@/app/lib/deck-book";
import type { LiveCard } from "../DailyPack/card-engine";
import { RARITY_LABELS } from "../DailyPack/FinishedFace";
import { createFreeCard, type FreeCard } from "../DailyPack/free-card";
import { getScreenRoom } from "../DailyPack/layout";
import { prefersCalmMotion } from "../DailyPack/motion";
import { SteeringWheel } from "../DailyPack/SteeringWheel";
import { DeckCard } from "./DeckCard";
import { getPoseOver, toEarnedCard } from "./deck-cards";
import styles from "./Deck.module.css";

/** Leaves room for the text below the card. */
const HELD_POSE = { x: 0, y: -52, scale: 1, rotateX: 0, rotateY: 0, rotateZ: 0 };

interface Props {
  pocket: DeckPocket;
  total: number;
  slot: HTMLElement;
  onClose: () => void;
}

export function DeckCardViewer({ pocket: { car, number }, total, slot, onClose }: Props) {
  const titleId = useId();
  const elementRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<FreeCard | null>(null);
  const drawnRef = useRef<LiveCard | null>(null);
  const isClosingRef = useRef(false);
  const card = toEarnedCard(car);

  async function close() {
    if (isClosingRef.current || !elementRef.current) return;
    isClosingRef.current = true;
    elementRef.current.closest<HTMLElement>("[data-viewer]")?.setAttribute("data-closing", "");
    await cardRef.current?.moveTo(getPoseOver(slot, elementRef.current.offsetWidth), "home");
    onClose();
  }

  const handleTap = useEffectEvent(() => { close(); });

  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const held = createFreeCard(element, {
      isCalm: prefersCalmMotion(),
      isLarge: true,
      start: getPoseOver(slot, element.offsetWidth),
      canDrag: () => !isClosingRef.current,
      getHome: () => HELD_POSE,
      getRoom: () => getScreenRoom(element),
      onPaint: (_, { x, y, strength }) => drawnRef.current?.target(x / 100 - 0.5, y / 100 - 0.5, strength),
      onTap: () => handleTap(),
    });
    cardRef.current = held;
    held.moveTo(HELD_POSE, "zoom");
    return held.dispose;
  }, [slot]);

  return createPortal(
    <div data-viewer className={styles.viewer}>
      <div ref={elementRef} className={styles.heldCard}>
        <div className={styles.heldFront}>
          <DeckCard card={card} cardNumber={number} cardCount={total} onDrawn={(drawn) => { drawnRef.current = drawn; }} />
        </div>
        <div className={styles.heldBack}><SteeringWheel /></div>
      </div>
      <Dialog labelledBy={titleId} onEscape={close} overlayClassName={styles.viewerOverlay} className={styles.viewerPanel}>
        <div>
          <h2 id={titleId}>{car.make} {car.model}</h2>
          <p>{car.year}, {card.vehicle.countryOfOrigin}. {RARITY_LABELS[card.vehicle.rarity]}.</p>
          {car.card && <p>Earned {formatDay(car.card.earnedAt)}</p>}
        </div>
        <button type="button" onClick={close} className={styles.whiteButton}>Back to my deck</button>
      </Dialog>
    </div>,
    document.body,
  );
}

function formatDay(date: string): string {
  return new Date(date).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" });
}
