// GET /api/deck/status — how many cards the player has, their newest ones, and what is waiting for them.
import type { NextRequest } from "next/server";
import { getBattleSummary } from "@/app/lib/battle";
import { getPlayerId } from "@/app/lib/player";
import { type DeckSummary, getDeckStatus } from "@/app/lib/player-cards";
import { hasStarterPack } from "@/app/lib/starter-pack";

export async function GET(request: NextRequest) {
  const playerId = await getPlayerId(request.cookies);
  const [status, isPackWaiting, battle] = await Promise.all([
    getDeckStatus(playerId), hasStarterPack(playerId), getBattleSummary(playerId),
  ]);
  return Response.json({ ...status, hasStarterPack: isPackWaiting, battle } satisfies DeckSummary);
}
