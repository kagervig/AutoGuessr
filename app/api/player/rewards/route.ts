// GET /api/player/rewards — the XP and badges the player got for one game, match or daily.
import type { NextRequest } from "next/server";
import { getRewards } from "@/app/lib/awards";
import { getPlayerId } from "@/app/lib/player";
import { prisma } from "@/app/lib/prisma";
import { getBattleSource, getDailySource, getGameSource } from "@/app/lib/xp-rules";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const [playerId, source] = await Promise.all([
    getPlayerId(request.cookies),
    findSource(searchParams),
  ]);
  const rewards = playerId && source ? await getRewards(playerId, source) : null;
  if (!rewards) return Response.json({ error: "No rewards" }, { status: 404 });
  return Response.json(rewards);
}

async function findSource(params: URLSearchParams): Promise<string | null> {
  const [gameId, battleId, dailySessionId] = ["gameId", "battleId", "dailySessionId"].map((name) => params.get(name));
  if (gameId) return getGameSource(gameId);
  if (battleId) return getBattleSource(battleId);
  if (!dailySessionId) return null;
  const session = await prisma.dailyChallengeSession.findUnique({
    where: { id: dailySessionId }, select: { challengeId: true },
  });
  return session && getDailySource(session.challengeId);
}
