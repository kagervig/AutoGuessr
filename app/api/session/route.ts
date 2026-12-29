import type { NextRequest } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { GameMode } from "@/app/lib/constants";
import { imageUrl, maxGameScore } from "@/app/lib/game";

// Session end is handled by /api/session/end

export async function GET(request: NextRequest) {
  const gameId = request.nextUrl.searchParams.get("gameId");
  if (!gameId) {
    return Response.json({ error: "gameId is required" }, { status: 400 });
  }

  const session = await prisma.gameSession.findUnique({
    where: { id: gameId },
    include: {
      rounds: {
        orderBy: { sequenceNumber: "asc" },
        include: {
          image: {
            select: {
              id: true,
              filename: true,
              vehicleId: true,
              vehicle: {
                select: { make: true, model: true, year: true, countryOfOrigin: true },
              },
            },
          },
          comparisonImage: { select: { vehicle: { select: { make: true, model: true, year: true } } } },
          guess: {
            include: {
              guessedVehicle: {
                select: { make: true, model: true, year: true },
              },
            },
          },
        },
      },
    },
  });

  if (!session) {
    return Response.json({ error: "Session not found" }, { status: 404 });
  }

  // These games prepare more rounds than anyone plays, so the unanswered ones were never shown.
  // In the others an unanswered round holds its answer, so it stays hidden until the game is over.
  const hasSpareRounds = session.mode === GameMode.HigherLower || session.mode === GameMode.TimeAttack;
  const visibleRounds = session.endedAt && !hasSpareRounds ? session.rounds : session.rounds.filter((r) => r.guess);

  // Enrich rounds with imageUrl
  const rounds = visibleRounds.map((r) => ({
    ...r,
    imageUrl: imageUrl(r.image.filename, r.image.vehicleId),
  }));

  return Response.json({
    ...session,
    rounds,
    maxScore: maxGameScore(session.mode, session.rounds.length),
    // Anyone with the results link can read this response.
    sessionToken: undefined,
    playerId: undefined,
  });
}

