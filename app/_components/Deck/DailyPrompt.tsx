"use client";
// Shown after every other mode: play the daily to build a deck, choose the cards it gave, or open the deck.
import { useRef } from "react";
import Link from "next/link";
import { useDeckStatus } from "@/app/_hooks/useDeckStatus";
import { useStartGame, type DailyPack } from "@/app/_hooks/useStartGame";
import { getFoilStyle } from "@/app/lib/pack-colors";
import { cn } from "@/app/lib/utils";
import { PackFront } from "../DailyPack/PackFront";
import { NextPackCountdown } from "../Home/NextPackCountdown";
import { CardFan } from "./CardFan";
import styles from "./Deck.module.css";

const FAN_SIZE = 3;

export function DailyPrompt({ pack }: { pack: DailyPack }) {
  const status = useDeckStatus();
  const { startDaily } = useStartGame();
  const packRef = useRef<HTMLDivElement>(null);
  if (!status) return null;

  if (status.today === "done") {
    return (
      <section className={cn(styles.prompt, styles.promptDone)}>
        <CardFan cards={status.newest.slice(0, FAN_SIZE)} cardCount={status.count} />
        <div>
          <h2>You&apos;ve played today&apos;s daily</h2>
          <NextPackCountdown today={pack.date} />
          <Link href="/deck" className={styles.whiteButton}>Open my deck</Link>
        </div>
      </section>
    );
  }

  const isWaiting = status.today === "waiting";
  return (
    <section className={styles.prompt}>
      <div ref={packRef} className={styles.promptPack} style={getFoilStyle(pack.color)} aria-hidden="true">
        <PackFront cardCount={pack.cardCount} date={pack.date} />
      </div>
      <div>
        <h2>{isWaiting ? "Your cards are waiting" : "Play the daily challenge to build your deck"}</h2>
        <p>
          {isWaiting
            ? "You finished a daily. Some of its cars are yours to pick."
            : `${pack.cardCount} cars. Keep two of the ones you get right.`}
        </p>
        {isWaiting ? (
          <Link href="/deck/choose" className={styles.whiteButton}>Choose my cards</Link>
        ) : (
          <button type="button" onClick={() => startDaily(pack, packRef.current)} className={styles.whiteButton}>
            Play today&apos;s daily
          </button>
        )}
      </div>
    </section>
  );
}
