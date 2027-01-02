// A few of the player's cards held in a fan, or dashed outlines while they have none.
import type { EarnedCard } from "@/app/lib/player-cards";
import { DeckCard } from "./DeckCard";
import styles from "./Deck.module.css";

const OUTLINE_COUNT = 3;

interface Props {
  cards: EarnedCard[];
  /** For the number on each card. */
  cardCount: number;
}

export function CardFan({ cards, cardCount }: Props) {
  return (
    <div className={styles.fan} aria-hidden="true">
      {cards.length === 0
        ? Array.from({ length: OUTLINE_COUNT }, (_, i) => <i key={i} className={styles.outline} />)
        : cards.map((card, i) => (
            <i key={`${card.vehicle.make} ${card.vehicle.model} ${i}`}>
              <DeckCard card={card} cardNumber={i + 1} cardCount={cardCount} isPlain />
            </i>
          ))}
    </div>
  );
}
