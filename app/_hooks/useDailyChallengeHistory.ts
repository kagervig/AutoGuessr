"use client";
// Fetches the current player's daily challenge history for a given month.
import { useEffect, useState } from "react";

export interface CalendarDayData {
  dateStr: string;
  state: "future" | "no-challenge" | "unplayed" | "played";
  score?: number;
  maxScore?: number;
  rank?: number;
  totalPlayers?: number;
  topPercent?: number;
}

export interface HistoryApiDay {
  date: string;
  challengeId: number;
  played: boolean;
  totalScore: number | null;
  maxScore: number;
  rank: number | null;
  totalPlayers: number | null;
  topPercent: number | null;
}

export function mapHistoryToDayData(
  apiDays: HistoryApiDay[],
  year: number,
  month: number,
  today: string,
): CalendarDayData[] {
  const totalDays = new Date(year, month, 0).getDate();
  const apiMap = new Map(apiDays.map((d) => [d.date, d]));

  return Array.from({ length: totalDays }, (_, i) => {
    const day = i + 1;
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    if (dateStr > today) return { dateStr, state: "future" as const };

    const entry = apiMap.get(dateStr);
    if (!entry) return { dateStr, state: "no-challenge" as const };
    if (entry.played && entry.totalScore !== null && entry.rank !== null) {
      return {
        dateStr,
        state: "played" as const,
        score: entry.totalScore,
        maxScore: entry.maxScore,
        rank: entry.rank,
        totalPlayers: entry.totalPlayers ?? undefined,
        topPercent: entry.topPercent ?? undefined,
      };
    }
    return { dateStr, state: "unplayed" as const };
  });
}

interface Result {
  days: CalendarDayData[];
  loading: boolean;
  error: string | null;
}

interface FetchResult {
  key: string;
  days: CalendarDayData[];
  error: string | null;
}

export function useDailyChallengeHistory(
  year: number,
  month: number,
  today: string,
): Result {
  // Deriving `loading` from key staleness avoids synchronous setState in the effect body.
  const requestKey = `${year}-${String(month).padStart(2, "0")}`;
  const [result, setResult] = useState<FetchResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;
    const params = new URLSearchParams({ month: monthStr });

    fetch(`/api/daily-challenge/history?${params.toString()}`, { signal: controller.signal })
      .then(async (r) => {
        const json = (await r.json()) as { days?: HistoryApiDay[]; error?: string };
        if (json.error) {
          setResult({ key: monthStr, days: [], error: json.error });
        } else if (json.days) {
          setResult({ key: monthStr, days: mapHistoryToDayData(json.days, year, month, today), error: null });
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name !== "AbortError") {
          setResult({ key: monthStr, days: [], error: "Failed to load challenge history." });
        }
      });

    return () => controller.abort();
  }, [year, month, today]);

  const isStale = result?.key !== requestKey;
  return {
    days: isStale ? [] : result!.days,
    loading: isStale,
    error: isStale ? null : result!.error,
  };
}
