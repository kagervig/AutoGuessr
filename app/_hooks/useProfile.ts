"use client";
// Loads the player's name, level and whether they are signed in.
import type { Profile } from "@/app/lib/profile";
import { reloadSharedData, useSharedData } from "./useSharedData";

const PROFILE_URL = "/api/player";

/** Null until it has loaded, and if it can't be. */
export function useProfile(): Profile | null {
  return useSharedData<Profile>(PROFILE_URL);
}

/** Call this after changing the profile, so the menu shows it too. */
export function reloadProfile(): void {
  reloadSharedData(PROFILE_URL);
}
