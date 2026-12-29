// Turns cars in the deck into cards, and finds where cards are on the screen.
import type { DeckBook, DeckCar, DeckPocket } from "@/app/lib/deck-book";
import type { EarnedCard } from "@/app/lib/player-cards";
import type { Pose } from "../DailyPack/card-body";

export function toEarnedCard({ make, model, year, country, card }: DeckCar): EarnedCard {
  return {
    vehicle: { make, model, year, countryOfOrigin: country ?? "Unknown", rarity: card?.rarity ?? "common" },
    imageUrl: card?.imageUrl ?? "",
  };
}

/** The cards earned at the last picking, in the order of their pockets. */
export function findNewestPockets(book: DeckBook): DeckPocket[] {
  const owned = book.pages.flatMap((page) => page.pockets.filter(({ car }) => car.card));
  const newest = owned.reduce((latest, { car }) => (car.card && car.card.earnedAt > latest ? car.card.earnedAt : latest), "");
  return owned.filter(({ car }) => car.card?.earnedAt === newest);
}

export function findPageOf(book: DeckBook, carId: string): number {
  return Math.max(0, book.pages.findIndex((page) => page.pockets.some(({ car }) => car.id === carId)));
}

/** The pose that puts a card of this width, centered on the screen, exactly over an element. */
export function getPoseOver(element: HTMLElement, cardWidth: number): Partial<Pose> {
  const box = element.getBoundingClientRect();
  return {
    x: box.left + box.width / 2 - window.innerWidth / 2,
    y: box.top + box.height / 2 - window.innerHeight / 2,
    scale: box.width / cardWidth,
    rotateX: 0,
    rotateY: 0,
    rotateZ: 0,
  };
}
