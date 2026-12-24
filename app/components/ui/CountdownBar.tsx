"use client";
// Shows the time left in a round as a shrinking bar with text. Remount it (via key) for each round.
import { useEffect, useState } from "react";
import { cn } from "@/app/lib/utils";

const TICK_MS = 250;
const WARNING_SECONDS = 5;

interface Props {
  label: string;
  durationMs: number;
  startRef: { current: number };
  isRunning: boolean;
}

export function CountdownBar({ label, durationMs, startRef, isRunning }: Props) {
  const [remainingMs, setRemainingMs] = useState(durationMs);

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setRemainingMs(Math.max(0, durationMs - (Date.now() - startRef.current)));
    }, TICK_MS);
    return () => clearInterval(interval);
  }, [durationMs, isRunning, startRef]);

  const seconds = Math.ceil(remainingMs / 1000);
  const isWarning = seconds <= WARNING_SECONDS;

  return (
    <div>
      <div role="timer" className="flex justify-between text-xs font-mono text-muted-foreground mb-1">
        <span>{label}</span>
        <span className={cn("font-bold tabular-nums", isWarning ? "text-red-400" : "text-white")}>{seconds}s</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className={cn("h-full rounded-full", isWarning ? "bg-red-400" : "bg-green-500")}
          style={{ width: `${(remainingMs / durationMs) * 100}%` }}
        />
      </div>
      <span role="status" className="sr-only">
        {isRunning && isWarning ? `${WARNING_SECONDS} seconds left` : ""}
      </span>
    </div>
  );
}
