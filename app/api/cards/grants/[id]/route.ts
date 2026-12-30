// Opens a reward: adds a starter pack's cards to the player's deck.
import type { NextRequest } from "next/server";
import { awardBadges, tryAward } from "@/app/lib/awards";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";
import { isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { getPlayerId } from "@/app/lib/player";
import { openStarterPack } from "@/app/lib/starter-pack";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, playerId, isOn] = await Promise.all([
    params, getPlayerId(request.cookies), isFeatureEnabled(FEATURE_FLAG_KEY.CardBattle),
  ]);
  const deckCount = isOn && playerId ? await openStarterPack(playerId, id) : null;
  if (!playerId || deckCount === null) return Response.json({ error: "This pack isn't yours to open" }, { status: 404 });
  await tryAward(() => awardBadges(playerId, null)); // A starter pack gives no XP
  return Response.json({ deckCount });
}
