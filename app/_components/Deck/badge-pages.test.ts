// Tests for the badges at the back of the binder.
import { expect, it } from "vitest";
import { BADGES } from "@/app/lib/badges";
import { buildDeckBook } from "@/app/lib/deck-book";
import { addBadgePages } from "./badge-pages";

const BOOK = buildDeckBook([{ id: "v-1", make: "Fiat", model: "Panda", year: 1980, country: "Italy", cards: [], versionCount: 1 }]);

it("puts the badges after the last country", () => {
  expect(addBadgePages(BOOK, []).sets.at(-1)).toEqual({ name: "Badges", owned: 0, total: BADGES.length, firstPage: 1 });
});

it("fits every badge into its pages", () => {
  expect(addBadgePages(BOOK, []).pages.flatMap((page) => page.badges ?? [])).toHaveLength(BADGES.length);
});

it("leaves the number of cards alone", () => {
  expect(addBadgePages(BOOK, [{ id: "collector", tier: 1 }])).toMatchObject({ owned: 0, total: 1 });
});
