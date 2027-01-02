// Lays the game's cars out as a ring binder: a set for each country, and nine pockets on a page.
import type { CardStats } from "./battle-stats";
import type { ShownBadge } from "./badge-list";
import type { RARITIES } from "./constants";
import { groupBy } from "./utils";

export const POCKETS_PER_PAGE = 9;
const SMALLEST_SET = 5;
const OTHER_COUNTRIES = "More countries";

/** One photo of a car that the player has. */
export interface DeckVersion {
  id: string;
  imageUrl: string;
  rarity: (typeof RARITIES)[number];
  earnedAt: string;
}

export interface DeckCar {
  id: string;
  make: string;
  model: string;
  year: number;
  /** Null when the stored country isn't one. */
  country: string | null;
  stats?: CardStats | null;
  /** The newest first. Empty while the player doesn't have the car. */
  cards: DeckVersion[];
  /** How many versions there are to collect. */
  versionCount: number;
}

export interface DeckSet {
  name: string;
  owned: number;
  total: number;
  firstPage: number;
}

export interface DeckPocket {
  number: number;
  car: DeckCar;
}

export interface DeckPage {
  setIndex: number;
  /** This page's place in its set, from 1. */
  pageInSet: number;
  pagesInSet: number;
  pockets: DeckPocket[];
  /** On the pages at the back, which hold badges in place of cards. */
  badges?: ShownBadge[];
}

export interface DeckBook {
  owned: number;
  total: number;
  sets: DeckSet[];
  pages: DeckPage[];
}

export function buildDeckBook(cars: DeckCar[]): DeckBook {
  const sets: DeckSet[] = [];
  const pages: DeckPage[] = [];
  let number = 1;
  for (const [name, setCars] of groupBySet(cars)) {
    const pagesInSet = Math.ceil(setCars.length / POCKETS_PER_PAGE);
    sets.push({ name, owned: countOwned(setCars), total: setCars.length, firstPage: pages.length });
    for (let i = 0; i < pagesInSet; i++) {
      const pageCars = setCars.slice(i * POCKETS_PER_PAGE, (i + 1) * POCKETS_PER_PAGE);
      const pockets = pageCars.map((car) => ({ number: number++, car }));
      pages.push({ setIndex: sets.length - 1, pageInSet: i + 1, pagesInSet, pockets });
    }
  }
  return { owned: countOwned(cars), total: cars.length, sets, pages };
}

function groupBySet(cars: DeckCar[]): [string, DeckCar[]][] {
  const byCountry = groupBy(cars, (car) => car.country);
  const others = byCountry.get(null) ?? [];
  byCountry.delete(null);
  const sets: [string, DeckCar[]][] = [];
  for (const [country, countryCars] of byCountry) {
    if (country === null || countryCars.length < SMALLEST_SET) others.push(...countryCars);
    else sets.push([country, countryCars]);
  }
  sets.sort(([nameA, a], [nameB, b]) => b.length - a.length || nameA.localeCompare(nameB));
  if (others.length > 0) sets.push([OTHER_COUNTRIES, others]);
  return sets.map(([name, setCars]) => [name, setCars.toSorted(compareCars)]);
}

function compareCars(a: DeckCar, b: DeckCar): number {
  return a.year - b.year || a.make.localeCompare(b.make) || a.model.localeCompare(b.model) || a.id.localeCompare(b.id);
}

function countOwned(cars: DeckCar[]): number {
  return cars.filter((car) => car.cards.length > 0).length;
}
