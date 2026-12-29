// GET /api/player/rewards — the XP and badges the player got for one game or daily.
import type { NextRequest } from "next/server";
import { getRewards } from "@/app/lib/awards";
import { getPlayerId } from "@/app/lib/player";
import { prisma } from "@/app/lib/prisma";
import { getDailySource, getGameSource } from "@/app/lib/xp-rules";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const [playerId, source] = await Promise.all([
    getPlayerId(request.cookies),
    findSource(searchParams.get("gameId"), searchParams.get("dailySessionId")),
  ]);
  const rewards = playerId && source ? await getRewards(playerId, source) : null;
  if (!rewards) return Response.json({ error: "No rewards" }, { status: 404 });
  return Response.json(rewards);
}

async function findSource(gameId: string | null, dailySessionId: string | null): Promise<string | null> {
  if (gameId) return getGameSource(gameId);
  if (!dailySessionId) return null;
  const session = await prisma.dailyChallengeSession.findUnique({
    where: { id: dailySessionId }, select: { challengeId: true },
  });
  return session && getDailySource(session.challengeId);
}
