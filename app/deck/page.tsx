// My deck: the cards a player has kept from their dailies.
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { DeckScreen } from "@/app/_components/Deck/DeckScreen";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";
import { isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { readPlayerId } from "@/app/lib/player";
import { getDeckBook, getDeckStatus } from "@/app/lib/player-cards";

export const metadata: Metadata = {
  title: "My deck — Autoguessr",
  description: "Every card you've kept from the daily challenge.",
};

interface Props {
  searchParams: Promise<{ arrived?: string }>;
}

export default async function DeckPage({ searchParams }: Props) {
  const { arrived } = await searchParams;
  const playerId = readPlayerId(await cookies());
  const [book, status, isDailyOn] = await Promise.all([
    getDeckBook(playerId),
    getDeckStatus(playerId),
    isFeatureEnabled(FEATURE_FLAG_KEY.DailyChallenge),
  ]);
  return (
    <DeckScreen
      book={book}
      daily={status.today}
      isDailyOn={isDailyOn}
      today={new Date().toISOString().slice(0, 10)}
      hasArrivals={arrived !== undefined}
    />
  );
}
