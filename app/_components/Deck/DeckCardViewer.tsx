"use client";
// A card taken out of the binder and held up to look at. It can be dragged, and flicked round to see its back.
// The arrows go through the versions of the car that the player has.
import { useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Dialog } from "@/app/components/ui/Dialog";
import type { DeckPocket } from "@/app/lib/deck-book";
import { cn } from "@/app/lib/utils";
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
  const [index, setIndex] = useState(0);
  const version = car.cards[index];
  const card = toEarnedCard(car, version);
  const hasVersions = car.cards.length > 1;
  const missing = car.versionCount - car.cards.length;

  function showVersion(step: 1 | -1) {
    if (!hasVersions || isClosingRef.current) return;
    setIndex((index + step + car.cards.length) % car.cards.length);
    cardRef.current?.moveTo(HELD_POSE, "home");
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowRight") showVersion(1);
    if (event.key === "ArrowLeft") showVersion(-1);
  }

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
    <div data-viewer className={styles.viewer} onKeyDown={handleKeyDown}>
      <div ref={elementRef} className={styles.heldCard}>
        <div className={styles.heldFront}>
          <DeckCard key={version.id} card={card} cardNumber={number} cardCount={total} onDrawn={(drawn) => { drawnRef.current = drawn; }} />
        </div>
        <div className={styles.heldBack}><SteeringWheel /></div>
      </div>
      <Dialog labelledBy={titleId} onEscape={close} overlayClassName={styles.viewerOverlay} className={cn(styles.viewerPanel, hasVersions && styles.stackPanel)}>
        <div>
          <h2 id={titleId}>{car.make} {car.model}</h2>
          <p>{car.year}, {card.vehicle.countryOfOrigin}. {RARITY_LABELS[card.vehicle.rarity]}.</p>{" "}
          <p>Earned {formatDay(version.earnedAt)}</p>
          {car.versionCount > 1 && (
            <p role="status">
              Version {index + 1} of {car.cards.length}.{missing > 0 && ` ${missing} more to find.`}
            </p>
          )}
        </div>
        {hasVersions && (
          <div className={styles.versionArrows}>
            <button type="button" aria-label="Previous version" onClick={() => showVersion(-1)}><ArrowLeft /></button>
            <button type="button" aria-label="Next version" onClick={() => showVersion(1)}><ArrowRight /></button>
          </div>
        )}
        <button type="button" onClick={close} className={styles.whiteButton}>Back to my deck</button>
      </Dialog>
    </div>,
    document.body,
  );
}

function formatDay(date: string): string {
  return new Date(date).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" });
}
