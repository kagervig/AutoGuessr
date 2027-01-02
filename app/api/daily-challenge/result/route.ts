// GET /api/daily-challenge/result — the score and current standing of a finished daily challenge session.
import type { NextRequest } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getDailyStanding } from "@/app/lib/daily-challenge";

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("sessionId");
  if (!sessionId) {
    return Response.json({ error: "sessionId is required" }, { status: 400 });
  }

  const session = await prisma.dailyChallengeSession.findUnique({
    where: { id: sessionId },
    select: { challengeId: true, totalScore: true, roundScores: true, timeRemainingMs: true, completedAt: true },
  });

  if (!session) {
    return Response.json({ error: "Session not found" }, { status: 404 });
  }

  if (!session.completedAt || session.totalScore === null) {
    return Response.json({ error: "Session is not finished" }, { status: 409 });
  }

  const standing = await getDailyStanding(session.challengeId, session.totalScore, session.timeRemainingMs);
  return Response.json({
    totalScore: session.totalScore,
    rounds: session.roundScores.map((score) => score > 0),
    ...standing,
  });
}
