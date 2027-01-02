"use client";
// Loading screen for a game, with a note when the first try failed.
import { LoadingScreen } from "@/app/components/ui/LoadingScreen";

export function GameLoadingScreen({ isRetrying }: { isRetrying: boolean }) {
  return (
    <LoadingScreen>
      {isRetrying && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 glass-panel rounded-xl px-5 py-3 text-sm text-white">
          Error loading game, please wait.
        </div>
      )}
    </LoadingScreen>
  );
}
