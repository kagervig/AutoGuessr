// A player's profile: their licence, badges and binder cover, and their account.
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ProfileScreen } from "@/app/_components/Profile/ProfileScreen";
import { getPlayer } from "@/app/lib/player";
import { loadStreaks } from "@/app/lib/player-facts";
import { getProfile, loadBadges } from "@/app/lib/profile";

export const metadata: Metadata = {
  title: "Profile — Autoguessr",
  description: "Your level, badges and binder cover.",
};

const SIGN_IN_NOTES: Record<string, string> = {
  failed: "Signing in didn't work. Please try again.",
  cancelled: "You're not signed in. Nothing has changed.",
};

interface Props {
  searchParams: Promise<{ signIn?: string }>;
}

export default async function ProfilePage({ searchParams }: Props) {
  const [{ signIn }, player] = await Promise.all([searchParams, cookies().then(getPlayer)]);
  const [profile, badges, streaks] = await Promise.all([
    getProfile(player),
    player ? loadBadges(player.id) : [],
    player ? loadStreaks(player.id) : { current: 0, best: 0 },
  ]);
  return <ProfileScreen profile={profile} badges={badges} streaks={streaks} note={SIGN_IN_NOTES[signIn ?? ""] ?? null} />;
}
