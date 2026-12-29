"use client";
// Loads the player's name, level and whether they are signed in.
import type { Profile } from "@/app/lib/profile";
import { useSharedData } from "./useSharedData";

/** Null until it has loaded, and if it can't be. */
export function useProfile(): Profile | null {
  return useSharedData<Profile>("/api/player");
}
