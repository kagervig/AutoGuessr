"use client";
// Daily challenge screen: loads the day's session, then shows the card game or the saved result.
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { LoadingScreen } from "@/app/components/ui/LoadingScreen";
import { useDailyChallengeLoader } from "@/app/_hooks/useDailyChallengeLoader";
import { usePlayerId } from "@/app/_hooks/usePlayerId";
import { DailyPackGame } from "./DailyPack/DailyPackGame";
import { DailySavedResult } from "./DailySavedResult";

interface Props {
  username?: string;
  date?: string;
}

export default function DailyChallengeScreen({ username = "", date }: Props) {
  const playerId = usePlayerId();
  const { data, loading, error, existingSessionId } = useDailyChallengeLoader({ date, playerId });

  if (loading) return <LoadingScreen />;
  if (existingSessionId) return <DailySavedResult sessionId={existingSessionId} />;
  if (error || !data) return <ErrorScreen message={error ?? "Failed to load daily challenge."} />;
  return <DailyPackGame data={data} username={username} />;
}
