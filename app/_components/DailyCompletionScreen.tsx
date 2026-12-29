"use client";
// Final score and standing for a finished Daily Challenge, and the way to the cards it gives.
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { Navbar } from "@/app/components/layout/Navbar";
import { GameMode } from "@/app/lib/constants";
import { getModeStyle } from "@/app/lib/mode-theme";
import type { PickState } from "@/app/lib/player-cards";
import { cn } from "@/app/lib/utils";
import { NextPackCountdown } from "./Home/NextPackCountdown";
import { RewardPanel } from "./Profile/RewardPanel";
import styles from "./Deck/Deck.module.css";

export interface DailyResult {
  totalScore: number;
  rank: number;
  totalPlayers: number;
  topPercent: number;
  /** Whether each round was right, in the order they were played. */
  rounds: boolean[];
}

interface Props extends DailyResult {
  sessionId: string;
}

export function DailyCompletionScreen({ sessionId, totalScore, rank, totalPlayers, topPercent, rounds }: Props) {
  const picks = useDailyPicks(sessionId);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const rightCount = rounds.filter(Boolean).length;
  const standing = [
    { label: "Rank", value: `#${rank}` },
    { label: "Players", value: totalPlayers.toLocaleString() },
    { label: "Top", value: `${topPercent}%` },
  ];

  return (
    <div className={styles.page} style={getModeStyle(GameMode.Daily)}>
      <Navbar />
      <main className={styles.score}>
        <h1>Daily challenge complete</h1>
        <p className={styles.total}>{totalScore.toLocaleString()}</p>
        <p className={styles.rightCount}>{rightCount} of {rounds.length} right</p>
        <ol className={styles.rounds}>
          {rounds.map((isRight, i) => (
            <li key={i} className={cn(isRight && styles.right)}>
              {isRight ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
              <span className="sr-only">{isRight ? "Right" : "Missed"}</span>
            </li>
          ))}
        </ol>
        <dl>
          {standing.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className={styles.keep}>
          {picks !== "loading" && <KeepCards picks={picks} rightCount={rightCount} today={today} />}
        </div>
        <RewardPanel dailySessionId={sessionId} />
      </main>
    </div>
  );
}

type Picks = PickState | "loading" | null;

/** Null when this daily gives no cards, or when they couldn't be loaded. The deck still offers them later. */
function useDailyPicks(sessionId: string): Picks {
  const [picks, setPicks] = useState<Picks>("loading");
  useEffect(() => {
    let isCancelled = false;
    fetch(`/api/daily-challenge/cards?${new URLSearchParams({ sessionId })}`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((state: PickState | null) => { if (!isCancelled) setPicks(state); });
    return () => { isCancelled = true; };
  }, [sessionId]);
  return picks;
}

function KeepCards({ picks, rightCount, today }: { picks: PickState | null; rightCount: number; today: string }) {
  if (picks && picks.pickCount > 0) {
    const isPair = picks.pickCount > 1;
    return (
      <>
        <p>{isPair ? "Two of these are yours to keep." : "One of these is yours to keep."}</p>
        <Link href="/deck/choose" className={styles.start}>{isPair ? "Choose your 2 cards" : "Choose your card"}</Link>
        <Link href="/" className={styles.quietLink}>Choose later</Link>
      </>
    );
  }
  return (
    <>
      {picks && <p>{describeNoPicks(picks, rightCount)}</p>}
      <Link href="/deck" className={styles.start}>Open my deck</Link>
      <Link href="/" className={styles.quietLink}>Back to Home</Link>
      <NextPackCountdown today={today} />
    </>
  );
}

function describeNoPicks({ picked }: PickState, rightCount: number): string {
  if (picked) return picked.length > 1 ? "Your two cards are in your deck." : "Your card is in your deck.";
  if (rightCount > 0) return "You already have every car you got right today.";
  return "No card today. Get one right in the next pack and it's yours to keep.";
}
