import type { NextRequest } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { imageUrl } from "@/app/lib/game";
import { GameMode } from "@/app/lib/constants";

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

  // Enrich rounds with imageUrl
  const rounds = session.rounds.map((r) => ({
    ...r,
    imageUrl: imageUrl(r.image.filename, r.image.vehicleId),
  }));

  let survivalStreak: number | null = null;
  let survivalRank: { rank: number; total: number } | null = null;

  if (session.mode === GameMode.Survival && session.finalScore != null && session.finalScore > 0) {
    survivalStreak = session.survivalStreak ?? null;

    const [higherCount, total] = await Promise.all([
      prisma.gameSession.count({
        where: {
          mode: GameMode.Survival,
          finalScore: { gt: session.finalScore },
          endedAt: { not: null },
        },
      }),
      prisma.gameSession.count({
        where: {
          mode: GameMode.Survival,
          endedAt: { not: null },
          finalScore: { not: null, gt: 0 },
        },
      }),
    ]);

    survivalRank = { rank: higherCount + 1, total };
  }

  return Response.json({ ...session, rounds, personalBest: null, survivalStreak, survivalRank });
}

