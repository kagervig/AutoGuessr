// POST /api/battle/[id]/play — settles one round of a match, and gives the XP once the last one is played.
import type { NextRequest } from "next/server";
import { awardBattle, tryAward } from "@/app/lib/awards";
import { InvalidPlayError, OutOfStepError, playRound } from "@/app/lib/battle";
import type { Play } from "@/app/lib/battle-match";
import { BATTLE_CALLS } from "@/app/lib/battle-rules";
import { BATTLE_STATS } from "@/app/lib/battle-stats";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";
import { isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { getPlayerId } from "@/app/lib/player";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, playerId, isOn, body] = await Promise.all([
    params, getPlayerId(request.cookies), isFeatureEnabled(FEATURE_FLAG_KEY.CardBattle), request.json().catch(() => null),
  ]);
  if (!isOn || !playerId) return notFound();
  if (!isPlay(body)) return Response.json({ error: "A round, car, stat and call are required" }, { status: 400 });
  try {
    const battle = await playRound(playerId, id, body);
    if (!battle) return notFound();
    if (battle.isOver) await tryAward(() => awardBattle(id));
    return Response.json(battle);
  } catch (error) {
    if (error instanceof InvalidPlayError) return Response.json({ error: error.message }, { status: 400 });
    // The browser is behind, so it gets the match as it stands.
    if (error instanceof OutOfStepError) return Response.json({ error: error.message, battle: error.battle }, { status: 409 });
    throw error;
  }
}

function notFound() {
  return Response.json({ error: "This match isn't yours to play" }, { status: 404 });
}

function isPlay(body: unknown): body is Play {
  if (typeof body !== "object" || body === null) return false;
  const { sequence, carId, stat, call } = body as Partial<Record<keyof Play, unknown>>;
  return Number.isInteger(sequence) && typeof carId === "string"
    && BATTLE_STATS.some((known) => known === stat) && BATTLE_CALLS.some((known) => known === call);
}
