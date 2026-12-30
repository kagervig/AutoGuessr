"use client";
// Shown when the server no longer recognizes the player's game.
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";

export function SessionLostScreen({ onReplay }: { onReplay: () => void }) {
  return (
    <ErrorScreen
      message="This game's session has expired, so it can't continue. Your browser may have cleared its cookies."
      retryLabel="Start Another Game"
      onRetry={onReplay}
    />
  );
}
