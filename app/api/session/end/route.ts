import type { NextRequest } from "next/server";
import { awardGame, tryAward } from "@/app/lib/awards";
import { prisma } from "@/app/lib/prisma";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { gameId } = body as { gameId: string };

  if (!gameId) {
    return Response.json({ error: "gameId is required" }, { status: 400 });
  }

  const session = await prisma.gameSession.findUnique({
    where: { id: gameId },
    select: {
      id: true,
      endedAt: true,
      sessionToken: true,
      rounds: { select: { guess: { select: { pointsEarned: true } } } },
    },
  });

  if (!session) {
    return Response.json({ error: "Session not found" }, { status: 404 });
  }

  const cookie = request.cookies.get(`st_${gameId}`)?.value;
  if (!cookie || cookie !== session.sessionToken) {
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }

  if (session.endedAt) {
    return Response.json({ error: "Session already ended" }, { status: 409 });
  }

  // Added up here because a score sent by the browser could be made up.
  const finalScore = session.rounds.reduce((sum, round) => sum + (round.guess?.pointsEarned ?? 0), 0);

  const endedSession = await prisma.gameSession.update({
    where: { id: gameId },
    data: { endedAt: new Date(), finalScore },
  });

  await tryAward(() => awardGame(gameId));

  return Response.json({ gameId, finalScore, endedAt: endedSession.endedAt });
}
