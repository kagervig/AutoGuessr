// Adds the player's badges to the back of the binder, as a set of their own.
import type { EarnedBadge } from "@/app/lib/badges";
import { POCKETS_PER_PAGE, type DeckBook } from "@/app/lib/deck-book";
import { countEarned, listBadges } from "@/app/lib/badge-list";

export function addBadgePages(book: DeckBook, earned: EarnedBadge[]): DeckBook {
  const badges = listBadges(earned);
  const pagesInSet = Math.ceil(badges.length / POCKETS_PER_PAGE);
  const pages = Array.from({ length: pagesInSet }, (_, i) => ({
    setIndex: book.sets.length,
    pageInSet: i + 1,
    pagesInSet,
    pockets: [],
    badges: badges.slice(i * POCKETS_PER_PAGE, (i + 1) * POCKETS_PER_PAGE),
  }));
  const set = { name: "Badges", owned: countEarned(earned), total: badges.length, firstPage: book.pages.length };
  return { ...book, sets: [...book.sets, set], pages: [...book.pages, ...pages] };
}
