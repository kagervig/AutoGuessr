"use client";
// Today's sealed pack on the homepage, with what the Daily Challenge is and how to start it.
import { useRef } from "react";
import { GameMode } from "@/app/lib/constants";
import { getModeStyle } from "@/app/lib/mode-theme";
import { getModeLabel, getTimeLimitSeconds } from "@/app/lib/modes";
import { getFoilStyle, type PackColor } from "@/app/lib/pack-colors";
import type { DeckStatus } from "@/app/lib/player-cards";
import { PackFront } from "../DailyPack/PackFront";
import { NextPackCountdown } from "./NextPackCountdown";
import styles from "./Home.module.css";

const LABELS = {
  open: { pack: "Open today's pack", start: "Play today's challenge" },
  waiting: { pack: "Choose cards from your last pack", start: "Choose your cards" },
  done: { pack: "See today's result", start: "View Results" },
};

interface Props {
  packColor: PackColor;
  cardCount: number;
  /** The day as YYYY-MM-DD. */
  today: string;
  /** Whether today's daily is still to play, or a finished one has cards to choose. */
  state: DeckStatus["today"];
  /** Receives the pack's own element, so it can be carried into the game. */
  onStart: (pack: HTMLElement | null) => void;
}

export function DailyOffer({ packColor, cardCount, today, state, onStart }: Props) {
  const packRef = useRef<HTMLButtonElement>(null);
  const handleStart = () => onStart(packRef.current);

  return (
    <>
      <button
        ref={packRef}
        type="button"
        aria-label={LABELS[state].pack}
        onClick={handleStart}
        className={styles.pack}
        style={getFoilStyle(packColor)}
      >
        <PackFront cardCount={cardCount} date={today} />
      </button>
      <div className={styles.today} style={getModeStyle(GameMode.Daily)}>
        <h2>{getModeLabel(GameMode.Daily)}</h2>
        <p>
          {state === "waiting" && "Your cards are waiting. Choose which ones to keep in your deck."}
          {state === "done" && "You've played today's pack. See how you did and where you rank."}
          {state === "open" &&
            `${cardCount} cars. Four choices and ${getTimeLimitSeconds(GameMode.Daily)} seconds for each. Everyone gets the
            same cars, and you get one try. Keep two of the ones you get right.`}
        </p>
        <NextPackCountdown today={today} />
        <button type="button" onClick={handleStart} className={styles.start}>
          {LABELS[state].start}
        </button>
      </div>
    </>
  );
}
