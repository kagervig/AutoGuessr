// POST /api/battle — starts a match of card battle with five cars from the player's deck.
import type { NextRequest } from "next/server";
import { InvalidHandError, startBattle } from "@/app/lib/battle";
import { BATTLE_MODES, type BattleMode } from "@/app/lib/battle-rules";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";
import { isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { getPlayerId } from "@/app/lib/player";

interface StartRequest {
  mode: BattleMode;
  carIds: string[];
}

export async function POST(request: NextRequest) {
  const [playerId, isOn, body] = await Promise.all([
    getPlayerId(request.cookies), isFeatureEnabled(FEATURE_FLAG_KEY.CardBattle), request.json().catch(() => null),
  ]);
  if (!isOn || !playerId) return Response.json({ error: "There is no match to start" }, { status: 404 });
  if (!isStartRequest(body)) return Response.json({ error: "A mode and a list of cars are required" }, { status: 400 });
  try {
    return Response.json({ id: await startBattle(playerId, body.mode, body.carIds) }, { status: 201 });
  } catch (error) {
    if (error instanceof InvalidHandError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }
}

function isStartRequest(body: unknown): body is StartRequest {
  if (typeof body !== "object" || body === null) return false;
  const { mode, carIds } = body as Partial<Record<keyof StartRequest, unknown>>;
  return BATTLE_MODES.some((known) => known === mode)
    && Array.isArray(carIds) && carIds.every((id) => typeof id === "string");
}
