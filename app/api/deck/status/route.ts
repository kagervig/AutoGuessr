// GET /api/deck/status — how many cards the player has, their newest ones, and where they are with the daily.
import type { NextRequest } from "next/server";
import { getPlayerId } from "@/app/lib/player";
import { type DeckSummary, getDeckStatus } from "@/app/lib/player-cards";
import { hasStarterPack } from "@/app/lib/starter-pack";

export async function GET(request: NextRequest) {
  const playerId = await getPlayerId(request.cookies);
  const [status, isPackWaiting] = await Promise.all([getDeckStatus(playerId), hasStarterPack(playerId)]);
  return Response.json({ ...status, hasStarterPack: isPackWaiting } satisfies DeckSummary);
}
