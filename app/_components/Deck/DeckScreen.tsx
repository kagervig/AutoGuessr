"use client";
// My deck: every card the player has kept, in a ring binder with a set for each country.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Navbar } from "@/app/components/layout/Navbar";
import { useMediaQuery } from "@/app/_hooks/useMediaQuery";
import { STARTER_PACK_SIZE } from "@/app/lib/card-reward-rules";
import { GameMode } from "@/app/lib/constants";
import type { Cover } from "@/app/lib/covers";
import { POCKETS_PER_PAGE, type DeckBook, type DeckPocket } from "@/app/lib/deck-book";
import { getModeStyle } from "@/app/lib/mode-theme";
import type { DeckStatus } from "@/app/lib/player-cards";
import { cn } from "@/app/lib/utils";
import type { FreeCard } from "../DailyPack/free-card";
import { prefersCalmMotion, wait } from "../DailyPack/motion";
import { NextPackCountdown } from "../Home/NextPackCountdown";
import { ArrivingCard } from "./ArrivingCard";
import { Binder, type BinderHandle } from "./Binder";
import { DeckCardViewer } from "./DeckCardViewer";
import { findNewestCards, findPageOf, getPoseOver, toEarnedCard } from "./deck-cards";
import { getDesign, releaseDesigns } from "./designs";
import { clampSpread } from "./page-turn";
import styles from "./Deck.module.css";

/** Room for two pages side by side, with the sets next to them. Deck.module.css has the same query. */
const PAIR_QUERY = "(min-width: 900px) and (min-height: 560px)";
const BETWEEN_ARRIVALS_MS = 260;

interface Props {
  book: DeckBook;
  /** Whether the player still has to play today's daily or choose from their last one. */
  daily: DeckStatus["today"];
  hasStarterPack: boolean;
  isDailyOn: boolean;
  /** The day in UTC, as YYYY-MM-DD. */
  today: string;
  /** The player has just chosen their cards, which fly into their pockets. */
  hasArrivals: boolean;
  cover: Cover;
  /** What the cards that just arrived gave the player. */
  arrivalNote: string | null;
  /** The player is a guest who could sign in to keep their cards. */
  canSave: boolean;
}

export function DeckScreen({ book, daily, hasStarterPack, isDailyOn, today, hasArrivals, cover, arrivalNote, canSave }: Props) {
  const step = useMediaQuery(PAIR_QUERY) ? 2 : 1;
  const binderRef = useRef<BinderHandle>(null);
  const setsRef = useRef<HTMLDivElement>(null);
  const arrivingRef = useRef(new Map<string, { card: FreeCard; element: HTMLElement }>());

  const [newest] = useState(() => findNewestCards(book));
  const [arrivals] = useState(() => (hasArrivals ? newest : []));
  const [landedIds, setLandedIds] = useState<ReadonlySet<string>>(new Set());
  const [page, setPage] = useState(() => (newest.length > 0 ? findPageOf(book, newest[0].pocket.car.id) : 0));
  const [opened, setOpened] = useState<{ pocket: DeckPocket; slot: HTMLElement } | null>(null);

  const isEmpty = book.owned === 0;
  const pageCount = book.pages.length;
  const at = clampSpread(page, pageCount, step);
  const shownPages = [at, at + 1].slice(0, step).filter((index) => index < pageCount);
  const shownSets = new Set(shownPages.map((index) => book.pages[index].setIndex));
  const firstSet = Math.min(...shownSets);

  const notice = isEmpty ? null : findNotice(daily, hasStarterPack, arrivalNote, canSave);

  const flying = arrivals.filter(({ version }) => !landedIds.has(version.id));
  const awayIds = new Set([...flying.map(({ version }) => version.id), ...(opened?.pocket.car.cards.map(({ id }) => id) ?? [])]);
  const newIds = new Set(arrivals.map(({ version }) => version.id));

  useEffect(() => {
    const row = setsRef.current;
    const button = row?.children[firstSet];
    if (!row || !(button instanceof HTMLElement)) return;
    const behavior = prefersCalmMotion() ? "auto" : "smooth";
    if (step === 1) row.scrollTo?.({ left: button.offsetLeft - 60, behavior });
    else row.scrollTo?.({ top: button.offsetTop - row.clientHeight / 2, behavior });
  }, [firstSet, step]);

  // Draws the pages on either side ahead of time, so their cards are finished when they come into view.
  useEffect(() => {
    const nearby = [...book.pages.slice(at + step, at + 2 * step), ...book.pages.slice(Math.max(0, at - step), at)];
    for (const { car, number } of nearby.flatMap((nearbyPage) => nearbyPage.pockets)) {
      if (car.cards[0]?.imageUrl) getDesign({ ...toEarnedCard(car), cardNumber: number, cardCount: book.total });
    }
    releaseDesigns(3 * step * POCKETS_PER_PAGE);
  }, [book, at, step]);

  async function handleOpened() {
    // Reloading the page shouldn't play the arrival again.
    if (hasArrivals) window.history.replaceState(null, "", "/deck");
    for (const { pocket: { car }, version } of arrivals) {
      await binderRef.current?.turnTo(findPageOf(book, car.id));
      const flight = arrivingRef.current.get(version.id);
      const slot = document.querySelector<HTMLElement>(`[data-car="${car.id}"]`);
      if (flight && slot) await flight.card.moveTo(getPoseOver(slot, flight.element.offsetWidth), "home");
      setLandedIds((ids) => new Set(ids).add(version.id));
      await wait(BETWEEN_ARRIVALS_MS);
    }
  }

  function turnBy(direction: 1 | -1) {
    binderRef.current?.turnTo(at + direction * step);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowRight") turnBy(1);
    if (event.key === "ArrowLeft") turnBy(-1);
  }

  return (
    <div className={cn(styles.page, styles.deck)} style={getModeStyle(GameMode.Daily)}>
      <Navbar />
      <main className={styles.binder} data-waiting={notice !== null} onKeyDown={handleKeyDown}>
        <header className={styles.deckHeader}>
          <h1>My deck</h1>
          <p><b>{book.owned}</b> of {book.total} cars</p>
          <progress className={styles.progress} value={book.owned} max={Math.max(1, book.total)} aria-hidden="true" />
        </header>
        {notice && (
          <Link href={notice.href} className={styles.waiting}>
            <span>{notice.text}</span> <b>{notice.action}</b>
          </Link>
        )}
        <div ref={setsRef} role="group" aria-label="Go to a set" className={styles.sets}>
          {book.sets.map(({ name, owned, total, firstPage }, i) => (
            <button
              key={name}
              type="button"
              aria-current={shownSets.has(i)}
              onClick={() => binderRef.current?.turnTo(firstPage)}
            >
              <b>{name}</b>
              <span>{owned}/{total}</span>
              <i style={{ "--share": owned / total } as React.CSSProperties} />
            </button>
          ))}
        </div>
        <div className={styles.desk}>
          <Binder
            ref={binderRef}
            book={book}
            step={step}
            page={page}
            hasCover={!isEmpty}
            cover={cover}
            awayIds={awayIds}
            newIds={newIds}
            onPageChange={setPage}
            onOpened={handleOpened}
            onOpenCard={(pocket, slot) => setOpened({ pocket, slot })}
          />
          {isEmpty && <EmptyDeck daily={daily} hasStarterPack={hasStarterPack} isDailyOn={isDailyOn} today={today} />}
        </div>
        <div className={styles.turn}>
          <button type="button" aria-label="Previous page" disabled={at === 0} onClick={() => turnBy(-1)}>
            <ArrowLeft />
          </button>
          <span role="status">{describePages(shownPages, pageCount)}</span>
          <button type="button" aria-label="Next page" disabled={at + step >= pageCount} onClick={() => turnBy(1)}>
            <ArrowRight />
          </button>
        </div>
      </main>
      {flying.map((card) => (
        <ArrivingCard
          key={card.version.id}
          card={card}
          total={book.total}
          index={arrivals.indexOf(card)}
          count={arrivals.length}
          onReady={(freeCard, element) => arrivingRef.current.set(card.version.id, { card: freeCard, element })}
        />
      ))}
      {opened && (
        <DeckCardViewer pocket={opened.pocket} slot={opened.slot} total={book.total} onClose={() => setOpened(null)} />
      )}
    </div>
  );
}

/** There is room for one, so the cards the player still has to choose or open come first. */
function findNotice(daily: Props["daily"], hasStarterPack: boolean, arrivalNote: string | null, canSave: boolean) {
  if (daily === "waiting") return { href: "/deck/choose", text: "Your new cards are waiting", action: "Choose them" };
  if (hasStarterPack) return { href: "/deck/starter", text: "Your starter pack is ready", action: "Open it" };
  if (arrivalNote) return { href: "/profile", text: arrivalNote, action: "See your profile" };
  if (canSave) return { href: "/profile", text: "Your deck only lives in this browser", action: "Keep it" };
  return null;
}

function describePages(pages: number[], pageCount: number): string {
  if (pages.length > 1) return `Pages ${pages[0] + 1} and ${pages[1] + 1} of ${pageCount}`;
  return `Page ${(pages[0] ?? 0) + 1} of ${pageCount}`;
}

function EmptyDeck({ daily, hasStarterPack, isDailyOn, today }: Pick<Props, "daily" | "hasStarterPack" | "isDailyOn" | "today">) {
  if (hasStarterPack) {
    return (
      <div className={styles.empty}>
        <h2>Your starter pack is ready</h2>
        <p>{STARTER_PACK_SIZE} cards to begin your deck.</p>
        <Link href="/deck/starter" className={styles.start}>Open it</Link>
      </div>
    );
  }
  return (
    <div className={styles.empty}>
      <h2>No cards yet</h2>
      {daily === "waiting" && (
        <>
          <p>Cards from your last daily are waiting for you.</p>
          <Link href="/deck/choose" className={styles.start}>Choose your cards</Link>
        </>
      )}
      {daily !== "waiting" && !isDailyOn && <p>The daily is off right now. Your first cards come from there.</p>}
      {daily === "open" && isDailyOn && (
        <>
          <p>Finish today&apos;s daily and keep two of the cars you get right.</p>
          <Link href={`/game?mode=${GameMode.Daily}`} className={styles.start}>Play the daily</Link>
        </>
      )}
      {daily === "done" && isDailyOn && (
        <>
          <p>Today&apos;s daily is done.</p>
          <NextPackCountdown today={today} />
        </>
      )}
    </div>
  );
}
