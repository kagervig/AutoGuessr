// The way into the deck from the homepage, showing the player's newest cards.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { DeckStatus } from "@/app/lib/player-cards";
import { CardFan } from "./CardFan";
import styles from "./Deck.module.css";

/** `status` is null while it loads. The band keeps its height, so nothing below it moves. */
export function DeckBand({ status }: { status: DeckStatus | null }) {
  const hasCards = status !== null && status.count > 0;
  return (
    <Link href="/deck" className={styles.band}>
      <div>
        <h2>{status && !hasCards ? "Start your deck" : "My deck"}</h2>
        {status && <p>{hasCards ? describeCount(status.count) : "Finish the daily and keep two cards."}</p>}
      </div>
      {status && <CardFan cards={status.newest} cardCount={status.count} />}
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}

function describeCount(count: number): string {
  return count === 1 ? "1 card" : `${count.toLocaleString()} cards`;
}
