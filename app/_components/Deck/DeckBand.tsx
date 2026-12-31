// The way into the deck from the homepage, showing the player's newest cards.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { DeckSummary } from "@/app/lib/player-cards";
import { CardFan } from "./CardFan";
import styles from "./Deck.module.css";

/** `status` is null while it loads. The band keeps its height, so nothing below it moves. */
export function DeckBand({ status }: { status: DeckSummary | null }) {
  const hasCards = status !== null && status.count > 0;
  const hasPack = status?.hasStarterPack ?? false;
  return (
    <Link href={hasPack ? "/deck/starter" : "/deck"} className={styles.band}>
      <div>
        <h2>{status && !hasCards ? "Start your deck" : "My deck"}</h2>
        {hasPack && <p>Your starter pack is ready to open.</p>}
        {status && !hasPack && <p>{hasCards ? describeCount(status.count) : "Finish the daily and keep two cards."}</p>}
      </div>
      {status && <CardFan cards={status.newest} cardCount={status.count} />}
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}

function describeCount(count: number): string {
  return count === 1 ? "1 card" : `${count.toLocaleString()} cards`;
}
