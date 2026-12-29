// Counts dailies played in a row. One missed day a week doesn't end a streak.

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_BETWEEN_FORGIVEN = 7;

export interface Streaks {
  current: number;
  best: number;
}

/** Days are in UTC, as YYYY-MM-DD, in any order. */
export function getStreaks(playedDays: string[], today: string): Streaks {
  const days = [...new Set(playedDays)].map(toDayNumber).sort((a, b) => a - b);
  let current = 0;
  let best = 0;
  let previous = -Infinity;
  let lastForgiven = -Infinity;

  function isUnbroken(day: number): boolean {
    const missed = day - previous - 1;
    return missed === 0 || (missed === 1 && day - 1 - lastForgiven >= DAYS_BETWEEN_FORGIVEN);
  }

  for (const day of days) {
    if (isUnbroken(day)) {
      if (day - previous === 2) lastForgiven = day - 1;
      current += 1;
    } else {
      current = 1;
      lastForgiven = -Infinity;
    }
    best = Math.max(best, current);
    previous = day;
  }

  const todayNumber = toDayNumber(today);
  // Today can still be played, so it only counts as missed once it is over.
  const isAlive = previous === todayNumber || isUnbroken(todayNumber);
  return { current: isAlive ? current : 0, best };
}

function toDayNumber(day: string): number {
  return Date.parse(`${day}T00:00:00Z`) / DAY_MS;
}
