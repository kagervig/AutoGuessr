// My deck: the cards a player has kept from their dailies.
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { addBadgePages } from "@/app/_components/Deck/badge-pages";
import { DeckScreen } from "@/app/_components/Deck/DeckScreen";
import { describeCardRewards } from "@/app/lib/awards";
import { getCover } from "@/app/lib/covers";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";
import { isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { getPlayer } from "@/app/lib/player";
import { getDeckBook, getDeckStatus } from "@/app/lib/player-cards";
import { getProfile, loadBadges } from "@/app/lib/profile";
import { hasStarterPack } from "@/app/lib/starter-pack";

export const metadata: Metadata = {
  title: "My deck — Autoguessr",
  description: "Every card you've kept from the daily challenge.",
};

interface Props {
  searchParams: Promise<{ arrived?: string }>;
}

export default async function DeckPage({ searchParams }: Props) {
  const { arrived } = await searchParams;
  const player = await getPlayer(await cookies());
  const playerId = player?.id ?? null;
  const [book, status, isPackWaiting, isDailyOn, profile, badges, arrivalNote] = await Promise.all([
    getDeckBook(playerId),
    getDeckStatus(playerId),
    hasStarterPack(playerId),
    isFeatureEnabled(FEATURE_FLAG_KEY.DailyChallenge),
    getProfile(player),
    playerId ? loadBadges(playerId) : [],
    playerId && arrived !== undefined ? describeCardRewards(playerId) : null,
  ]);
  return (
    <DeckScreen
      book={addBadgePages(book, badges)}
      daily={status.today}
      hasStarterPack={isPackWaiting}
      isDailyOn={isDailyOn}
      today={new Date().toISOString().slice(0, 10)}
      hasArrivals={arrived !== undefined}
      cover={getCover(profile.coverId, profile.progress.level)}
      arrivalNote={arrivalNote}
      canSave={profile.canSignIn && !profile.isSignedIn}
    />
  );
}
