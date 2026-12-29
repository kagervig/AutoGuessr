"use client";
// Today's sealed pack on the homepage, with what the Daily Challenge is and how to start it.
import { useRef } from "react";
import { GameMode } from "@/app/lib/constants";
import { getModeStyle } from "@/app/lib/mode-theme";
import { getModeLabel, getTimeLimitSeconds } from "@/app/lib/modes";
import { getFoilStyle, type PackColor } from "@/app/lib/pack-colors";
import { PackFront } from "../DailyPack/PackFront";
import { NextPackCountdown } from "./NextPackCountdown";
import styles from "./Home.module.css";

interface Props {
  packColor: PackColor;
  cardCount: number;
  /** The day as YYYY-MM-DD. */
  today: string;
  isFinished: boolean;
  /** Receives the pack's own element, so it can be carried into the game. */
  onStart: (pack: HTMLElement | null) => void;
}

export function DailyOffer({ packColor, cardCount, today, isFinished, onStart }: Props) {
  const packRef = useRef<HTMLButtonElement>(null);
  const handleStart = () => onStart(packRef.current);

  return (
    <>
      <button
        ref={packRef}
        type="button"
        aria-label={isFinished ? "See today's result" : "Open today's pack"}
        onClick={handleStart}
        className={styles.pack}
        style={getFoilStyle(packColor)}
      >
        <PackFront cardCount={cardCount} date={today} />
      </button>
      <div className={styles.today} style={getModeStyle(GameMode.Daily)}>
        <h2>{getModeLabel(GameMode.Daily)}</h2>
        <p>
          {cardCount} cars. Four choices and {getTimeLimitSeconds(GameMode.Daily)} seconds for each. Everyone gets the
          same cars, and you get one try. See where you rank.
        </p>
        <NextPackCountdown today={today} />
        <button type="button" onClick={handleStart} className={styles.start}>
          {isFinished ? "View Results" : "Play today's challenge"}
        </button>
      </div>
    </>
  );
}
