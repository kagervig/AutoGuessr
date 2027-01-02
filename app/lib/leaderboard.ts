// The leaderboard's pure, shared rules: board ids and periods, UTC period starts, the weekly daily sum, and score units.
import { GameMode, type ModeId } from "@/app/lib/constants";

/** A board is one game mode (including the daily). The board list is the enabled modes, from getEnabledModes(). */
export type BoardId = ModeId;

export const BOARD_PERIODS = ["day", "week", "alltime"] as const;
export type BoardPeriod = (typeof BOARD_PERIODS)[number];

export function isBoardPeriod(value: string): value is BoardPeriod {
  return (BOARD_PERIODS as readonly string[]).includes(value);
}

/** The first moment that counts for a period, at midnight UTC (weeks on Monday). All time reaches back to the epoch. */
export function periodStartUtc(period: BoardPeriod, now: Date = new Date()): Date {
  if (period === "alltime") return new Date(0);
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (period === "week") {
    const sinceMonday = (start.getUTCDay() + 6) % 7; // getUTCDay: 0 Sun … 6 Sat
    start.setUTCDate(start.getUTCDate() - sinceMonday);
  }
  return start;
}

/** This week's daily board adds each day's score together; every other board takes a single best result. */
export function isDailyWeekSum(board: BoardId, period: BoardPeriod): boolean {
  return board === GameMode.Daily && period === "week";
}

export function unitLabel(board: BoardId): string {
  if (board === GameMode.TimeAttack) return "cars";
  if (board === GameMode.HigherLower) return "in a row";
  return "points";
}

/** The score with its unit, for a headline or a card: "20 cars", "7 in a row", "22,350 points". */
export function formatAmount(board: BoardId, n: number): string {
  if (board === GameMode.TimeAttack) return `${n} car${n === 1 ? "" : "s"}`;
  if (board === GameMode.HigherLower) return `${n}`;
  return `${n.toLocaleString("en-CA")} point${n === 1 ? "" : "s"}`;
}
