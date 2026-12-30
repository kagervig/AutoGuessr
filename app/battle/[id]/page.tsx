// One match of card battle, as far as it has been played.
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { BattleScreen } from "@/app/_components/Battle/BattleScreen";
import { getBattle } from "@/app/lib/battle";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";
import { isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { getPlayerId } from "@/app/lib/player";

export const metadata: Metadata = { title: "Your match — Autoguessr" };

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, playerId, isOn] = await Promise.all([
    params, cookies().then(getPlayerId), isFeatureEnabled(FEATURE_FLAG_KEY.CardBattle),
  ]);
  const battle = isOn && playerId ? await getBattle(playerId, id) : null;
  if (!battle) notFound();
  return <BattleScreen battle={battle} />;
}
