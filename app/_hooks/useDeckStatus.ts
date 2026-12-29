"use client";
// Loads how many cards the player has and where they are with the daily.
import type { DeckStatus } from "@/app/lib/player-cards";
import { useSharedData } from "./useSharedData";

/** Null until it has loaded, and if it can't be. */
export function useDeckStatus(): DeckStatus | null {
  return useSharedData<DeckStatus>("/api/deck/status");
}
