// GET /api/deck/status — how many cards the player has, their newest ones, and where they are with the daily.
import type { NextRequest } from "next/server";
import { getPlayerId } from "@/app/lib/player";
import { getDeckStatus } from "@/app/lib/player-cards";

export async function GET(request: NextRequest) {
  return Response.json(await getDeckStatus(await getPlayerId(request.cookies)));
}
