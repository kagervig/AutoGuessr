// Saves a change to the player's profile.
import { reloadProfile } from "@/app/_hooks/useProfile";

/** Returns why it couldn't be saved, or null when it was. */
export async function changeProfile(change: { username: string } | { coverId: string } | { avatarId: string }): Promise<string | null> {
  try {
    const res = await fetch("/api/player", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(change),
    });
    if (res.ok) {
      reloadProfile();
      return null;
    }
    const { error } = await res.json();
    return error ?? "Couldn't save that. Please try again.";
  } catch {
    return "Couldn't save that. Check your connection and try again.";
  }
}
