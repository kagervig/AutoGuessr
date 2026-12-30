// Card battle: choose a mode and five cards, or carry on with an unfinished match.
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { BattleLobby } from "@/app/_components/Battle/BattleLobby";
import { getBattle, getBattleLobby } from "@/app/lib/battle";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";
import { isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { getPlayerId } from "@/app/lib/player";
import { hasStarterPack } from "@/app/lib/starter-pack";

export const metadata: Metadata = {
  title: "Card battle — Autoguessr",
  description: "Play five cards from your deck against rival cars.",
};

interface Props {
  searchParams: Promise<{ again?: string | string[] }>;
}

export default async function BattlePage({ searchParams }: Props) {
  if (!(await isFeatureEnabled(FEATURE_FLAG_KEY.CardBattle))) notFound();
  const [{ again }, playerId] = await Promise.all([searchParams, cookies().then(getPlayerId)]);
  const [lobby, isPackWaiting, last] = await Promise.all([
    playerId ? getBattleLobby(playerId) : { cars: [], unfinished: null },
    hasStarterPack(playerId),
    playerId && typeof again === "string" ? getBattle(playerId, again) : null,
  ]);
  return (
    <BattleLobby
      {...lobby}
      hasStarterPack={isPackWaiting}
      lastMatch={last && { mode: last.mode, carIds: last.hand.map(({ carId }) => carId) }}
    />
  );
}
