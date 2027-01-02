"use client";
// Loads and shows the result of a Daily Challenge the player has already finished.
import { useEffect, useState } from "react";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { LoadingScreen } from "@/app/components/ui/LoadingScreen";
import { DailyCompletionScreen } from "./DailyCompletionScreen";
import type { DailyResult } from "./DailyCompletionScreen";

export function DailySavedResult({ sessionId }: { sessionId: string }) {
  const [result, setResult] = useState<DailyResult | null>(null);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCancelled = false;
    fetch(`/api/daily-challenge/result?${new URLSearchParams({ sessionId })}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data: DailyResult) => { if (!isCancelled) setResult(data); })
      .catch(() => { if (!isCancelled) setHasError(true); });
    return () => { isCancelled = true; };
  }, [sessionId, attempt]);

  function handleRetry() {
    setHasError(false);
    setAttempt((n) => n + 1);
  }

  if (hasError) return <ErrorScreen message="Failed to load your Daily Challenge result." onRetry={handleRetry} />;
  if (!result) return <LoadingScreen label="Loading results" />;
  return <DailyCompletionScreen sessionId={sessionId} {...result} />;
}
