// Turns cars in the deck into cards, and finds where cards are on the screen.
import type { DeckBook, DeckCar, DeckPocket, DeckVersion } from "@/app/lib/deck-book";
import type { EarnedCard } from "@/app/lib/player-cards";
import type { Pose } from "../DailyPack/card-body";

/** One version of a car, the newest unless another is asked for. */
export function toEarnedCard({ make, model, year, country, stats, cards }: DeckCar, version = cards[0]): EarnedCard {
  return {
    vehicle: { make, model, year, countryOfOrigin: country ?? "Unknown", rarity: version?.rarity ?? "common", stats },
    imageUrl: version?.imageUrl ?? "",
  };
}

export interface PocketCard {
  pocket: DeckPocket;
  version: DeckVersion;
}

/** The cards earned at the last picking, in the order of their pockets. Two can be versions of one car. */
export function findNewestCards(book: DeckBook): PocketCard[] {
  const owned = book.pages.flatMap((page) =>
    page.pockets.flatMap((pocket) => pocket.car.cards.map((version) => ({ pocket, version }))),
  );
  const newest = owned.reduce((latest, { version }) => (version.earnedAt > latest ? version.earnedAt : latest), "");
  return owned.filter(({ version }) => version.earnedAt === newest);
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
