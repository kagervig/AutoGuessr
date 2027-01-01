"use client";
// A card the player has earned, at whatever width its parent sets in --card-width.
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import type { EarnedCard } from "@/app/lib/player-cards";
import { DESIGN_WIDTH } from "../DailyPack/draw-card";
import type { LiveCard } from "../DailyPack/card-engine";
import { FinishedFace } from "../DailyPack/FinishedFace";
import { getDesign, PHOTO_SIZES } from "./designs";
import styles from "./Deck.module.css";

interface Props {
  card: EarnedCard;
  cardNumber: number;
  cardCount: number;
  /** Leaves out the maker's design, for small cards on pages that shouldn't load the card engine. */
  isPlain?: boolean;
  /** Receives the drawn design, to move the light on it. */
  onDrawn?: (card: LiveCard) => void;
}

export function DeckCard({ card, cardNumber, cardCount, isPlain = false, onDrawn }: Props) {
  const { vehicle, imageUrl } = card;
  const { make, model, year, countryOfOrigin, rarity, stats } = vehicle;
  const cardRef = useRef<HTMLDivElement>(null);
  const handleDrawn = useEffectEvent((drawn: LiveCard) => onDrawn?.(drawn));

  useLayoutEffect(() => {
    const element = cardRef.current;
    const host = element?.querySelector<HTMLElement>("[data-design]");
    if (!element || !host || isPlain || !imageUrl) return;

    const setScale = () => element.style.setProperty("--design-scale", String(element.offsetWidth / DESIGN_WIDTH));
    setScale();
    const observer = new ResizeObserver(setScale);
    observer.observe(element);

    let isLive = true;
    const design = getDesign({
      vehicle: { make, model, year, countryOfOrigin, rarity, stats }, imageUrl, cardNumber, cardCount,
    });
    host.append(design.element);
    design.card.then((drawn) => {
      if (!isLive || !drawn) return;
      if (host.parentElement) host.parentElement.dataset.drawn = "";
      handleDrawn(drawn);
    });
    return () => {
      isLive = false;
      observer.disconnect();
      if (design.element.parentElement === host) design.element.remove();
    };
  }, [make, model, year, countryOfOrigin, rarity, stats, imageUrl, cardNumber, cardCount, isPlain]);

  return (
    <div ref={cardRef} className={styles.card}>
      <FinishedFace
        vehicle={vehicle}
        label={`${make} ${model}`}
        imageUrl={imageUrl}
        photoSizes={PHOTO_SIZES}
        cardNumber={cardNumber}
        cardCount={cardCount}
      />
    </div>
  );
}
