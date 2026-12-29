"use client";
// Counts down to the next daily pack, which arrives at midnight UTC, and then loads it.
import { useEffect, useEffectEvent, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./Home.module.css";

const MS_PER_DAY = 86_400_000;
const TICK_MS = 1000;
const PLACEHOLDER = "--:--:--";

interface Props {
  /** The day of the pack on show, as YYYY-MM-DD. */
  today: string;
}

export function NextPackCountdown({ today }: Props) {
  const router = useRouter();
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  const handleTick = useEffectEvent((): boolean => {
    const left = Date.parse(today) + MS_PER_DAY - Date.now();
    setRemainingMs(Math.max(0, left));
    if (left <= 0) router.refresh();
    return left > 0;
  });

  useEffect(() => {
    const interval = setInterval(() => {
      if (!handleTick()) clearInterval(interval);
    }, TICK_MS);
    return () => clearInterval(interval);
  }, [today]);

  return (
    <p className={styles.countdown}>
      Next pack in <span role="timer">{remainingMs === null ? PLACEHOLDER : formatClock(remainingMs)}</span>
    </p>
  );
}

function formatClock(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60]
    .map((part) => String(Math.floor(part)).padStart(2, "0"))
    .join(":");
}
