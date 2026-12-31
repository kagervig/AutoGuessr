// One page of the binder: nine pockets, with the player's cards in some and the names of missing cars in the rest.
import type { DeckBook, DeckCar, DeckPocket } from "@/app/lib/deck-book";
import { BadgeIcon } from "../Profile/BadgeIcon";
import { DeckSlot } from "./DeckSlot";
import styles from "./Deck.module.css";

interface Props {
  book: DeckBook;
  /** Null for blank paper, as is a page past the end of the book. */
  pageIndex: number | null;
  /** Cards that are out of their pockets. */
  awayIds: ReadonlySet<string>;
  newIds: ReadonlySet<string>;
  /** Not while the page is turning. */
  isUsable: boolean;
  onOpen: (pocket: DeckPocket, slot: HTMLElement) => void;
}

export function BinderPage({ book, pageIndex, awayIds, newIds, isUsable, onOpen }: Props) {
  const page = pageIndex === null ? undefined : book.pages[pageIndex];
  if (!page) return <section className={styles.paper} aria-hidden="true" />;

  const set = book.sets[page.setIndex];
  return (
    <section className={styles.paper} aria-label={`${set.name}, page ${page.pageInSet} of ${page.pagesInSet}`}>
      <h2>
        {set.name}
        {page.pagesInSet > 1 && <small>{page.pageInSet} of {page.pagesInSet}</small>}
        <b>{set.owned}/{set.total}</b>
      </h2>
      <ol className={styles.pockets}>
        {page.badges?.map(({ id, name, tier, description, isHidden }) => (
          <li key={id} className={styles.badge}>
            <div><BadgeIcon id={id} tier={tier} isHidden={isHidden} /></div>
            <b>{name}</b>
            <span>{tier && <span className="sr-only">Earned. </span>}{description}</span>
          </li>
        ))}
        {page.pockets.map((pocket) => (
          <li key={pocket.car.id} className={styles.pocket} data-empty={pocket.car.cards.length === 0}>
            {pocket.car.cards.length > 0 ? (
              <DeckSlot
                pocket={pocket}
                total={book.total}
                awayIds={awayIds}
                isUsable={isUsable}
                onOpen={(slot) => onOpen(pocket, slot)}
              />
            ) : (
              <MissingCar number={pocket.number} car={pocket.car} />
            )}
            {pocket.car.cards.some(({ id }) => newIds.has(id) && !awayIds.has(id)) && <span className={styles.newTag}>New</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function MissingCar({ number, car }: { number: number; car: DeckCar }) {
  const name = `${car.make} ${car.model}`;
  // Lines can break at a space or after a hyphen.
  const longestWord = Math.max(...name.split(/\s|(?<=-)/).map(({ length }) => length));
  return (
    <>
      <b>{number}</b>
      <span className={styles.missingName} style={{ "--longest-word": longestWord } as React.CSSProperties}>{name}</span>
    </>
  );
}
