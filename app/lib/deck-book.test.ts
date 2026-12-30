// Tests for laying cars out in the deck's sets and pages.
import { describe, expect, it } from "vitest";
import { buildDeckBook, type DeckCar } from "./deck-book";

function makeCars(country: string, count: number, firstYear = 1990): DeckCar[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${country}-${i}`, make: "Make", model: `Model ${i}`, year: firstYear + i, country, cards: [], versionCount: 1,
  }));
}

const CARD = { id: "card-1", imageUrl: "https://img.test/car", rarity: "rare", earnedAt: "2026-12-01T00:00:00.000Z" } as const;

describe("buildDeckBook", () => {
  it("makes a set for each country, the largest first", () => {
    const book = buildDeckBook([...makeCars("Italy", 5), ...makeCars("Japan", 6)]);
    expect(book.sets.map((set) => set.name)).toEqual(["Japan", "Italy"]);
  });

  it("puts countries with fewer than five cars together at the end", () => {
    const book = buildDeckBook([...makeCars("Sweden", 4), ...makeCars("Russia", 3), ...makeCars("Japan", 5)]);
    expect(book.sets.map((set) => [set.name, set.total])).toEqual([["Japan", 5], ["More countries", 7]]);
  });

  it("puts cars without a known country in More countries, however many there are", () => {
    const cars = makeCars("chic", 6).map((car) => ({ ...car, country: null }));
    expect(buildDeckBook(cars).sets[0].name).toBe("More countries");
  });

  it("sorts a set by year", () => {
    const book = buildDeckBook(makeCars("Italy", 5).reverse());
    expect(book.pages[0].pockets.map(({ car }) => car.year)).toEqual([1990, 1991, 1992, 1993, 1994]);
  });

  it("holds nine pockets on a page", () => {
    const book = buildDeckBook(makeCars("Italy", 10));
    expect(book.pages.map((page) => page.pockets.length)).toEqual([9, 1]);
  });

  it("numbers pockets through the whole book", () => {
    const book = buildDeckBook([...makeCars("Japan", 6), ...makeCars("Italy", 5)]);
    expect(book.pages[1].pockets[0].number).toBe(7);
  });

  it("says where each set starts", () => {
    const book = buildDeckBook([...makeCars("Japan", 10), ...makeCars("Italy", 5)]);
    expect(book.sets.map((set) => set.firstPage)).toEqual([0, 2]);
  });

  it("counts a car once, however many versions the player has", () => {
    const [first, ...rest] = makeCars("Japan", 5);
    const book = buildDeckBook([{ ...first, cards: [CARD, { ...CARD, id: "card-2" }], versionCount: 2 }, ...rest]);
    expect([book.owned, book.total, book.sets[0].owned]).toEqual([1, 5, 1]);
  });
});
