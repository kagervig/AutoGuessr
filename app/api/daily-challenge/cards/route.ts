// GET and POST /api/daily-challenge/cards — the cards a finished daily offers its player, and saving their picks.
import type { NextRequest } from "next/server";
import { awardCards, tryAward } from "@/app/lib/awards";
import { getPlayerId } from "@/app/lib/player";
import { claimCards, getPickState, InvalidPickError } from "@/app/lib/player-cards";

function reject(error: string, status: number): Response {
  return Response.json({ error }, { status });
}

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("sessionId");
  if (!sessionId) return reject("sessionId is required", 400);

  const playerId = await getPlayerId(request.cookies);
  const state = playerId ? await getPickState(playerId, sessionId) : null;
  if (!state) return reject("This daily has no cards for you", 404);
  if (state === "unfinished") return reject("Session is not finished", 409);
  return Response.json(state);
}

function isPick(body: unknown): body is { sessionId: string; roundIndexes: number[] } {
  const { sessionId, roundIndexes } = (body ?? {}) as Record<string, unknown>;
  return typeof sessionId === "string" && Array.isArray(roundIndexes) && roundIndexes.every(Number.isInteger);
}

export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  if (!isPick(body)) return reject("sessionId and roundIndexes are required", 400);

  const playerId = await getPlayerId(request.cookies);
  if (!playerId) return reject("This daily has no cards for you", 404);

  try {
    const cards = await claimCards(playerId, body.sessionId, body.roundIndexes);
    if (cards) {
      await tryAward(() => awardCards(playerId, body.sessionId, cards.length));
      return Response.json({ cards });
    }
  } catch (error) {
    if (error instanceof InvalidPickError) return reject(error.message, 400);
    throw error;
  }

  // Already claimed: answer with the cards it gave, so a lost reply can be asked for again.
  const state = await getPickState(playerId, body.sessionId);
  if (state === "unfinished") return reject("Session is not finished", 409);
  if (!state?.picked) return reject("This daily has no cards for you", 404);
  return Response.json({ cards: state.picked });
}
