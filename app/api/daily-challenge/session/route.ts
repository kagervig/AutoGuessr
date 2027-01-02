// Endpoint for bootstrapping a daily challenge game session.
import type { NextRequest } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";
import {
  shuffle,
  selectDistractors,
  vehicleLabel,
  imageUrl,
  type VehicleForDistractor,
} from "@/app/lib/game";
import {
  getOrCreateTodaysChallenge,
  getChallengeByDate,
} from "@/app/lib/daily-challenge";
import { getOrCreateTodaysFeatured } from "@/app/lib/car-of-the-day";
import { getOrCreatePlayer, rememberPlayer, savePlayer } from "@/app/lib/player";
import { createSeededRandom } from "@/app/lib/seeded-random";

const PLAYED_COOKIE_MAX_AGE = 60 * 60 * 24 * 366; // 366 days

function playedCookieName(challengeId: number) {
  return `dc_played_${challengeId}`;
}

type RoundBonus = { isHardcore: boolean; isCotd: boolean; isRareFind: boolean };

const SESSION_SELECT = {
  id: true,
  playerId: true,
  challengeId: true,
  answerVehicleIds: true,
  roundBonuses: true,
  roundScores: true,
  completedAt: true,
} as const;

function findSessionById(id: string) {
  return prisma.dailyChallengeSession.findUnique({ where: { id }, select: SESSION_SELECT });
}

function findSessionByPlayer(playerId: string, challengeId: number) {
  return prisma.dailyChallengeSession.findUnique({
    where: { playerId_challengeId: { playerId, challengeId } },
    select: SESSION_SELECT,
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const dateParam = searchParams.get("date");
  const player = await getOrCreatePlayer(request.cookies, searchParams.get("playerId"));
  const playerId = player.id;

  const todayStr = new Date().toISOString().slice(0, 10);
  const targetDate = dateParam ?? todayStr;
  const isLocal = process.env.IS_LOCAL === "true";

  if (targetDate > todayStr) {
    return Response.json({ error: "This challenge is not yet available." }, { status: 403 });
  }

  const challenge =
    targetDate === todayStr
      ? await getOrCreateTodaysChallenge()
      : await getChallengeByDate(targetDate);

  if (!challenge) {
    return Response.json({ error: "Daily challenge not found for this date." }, { status: 404 });
  }

  // Cookie-based play-once check — works for all users including anonymous.
  const cookieName = playedCookieName(challenge.id);
  const existingCookie = request.cookies.get(cookieName)?.value;
  const cookieSession = existingCookie ? await findSessionById(existingCookie) : null;

  // DB-based play-once check — cross-device enforcement for registered players.
  const playerSession = await findSessionByPlayer(playerId, challenge.id);

  // On a shared browser the cookie can be from someone else, whose game isn't this player's to finish or be stopped by.
  const isCookieOurs =
    cookieSession?.challengeId === challenge.id && (cookieSession.playerId === null || cookieSession.playerId === playerId);
  let savedSession = playerSession ?? (isCookieOurs ? cookieSession : null);

  if (savedSession?.completedAt) {
    if (!isLocal) {
      return Response.json(
        { error: "You have already played this challenge.", existingSessionId: savedSession.id },
        { status: 403 }
      );
    }
    if (playerSession) {
      // In development, automatically delete the old session to allow replaying.
      // Two starts at once can both get here, and the second finds nothing left to delete.
      await prisma.dailyChallengeSession.deleteMany({ where: { id: playerSession.id } });
    }
    savedSession = null;
  }

  // Fetch all image data, the featured vehicle, and the full vehicle pool in parallel so we can
  // build round choices without sequential round-trips.
  const [images, featured, allVehicles] = await Promise.all([
    prisma.image.findMany({
      where: { id: { in: challenge.imageIds } },
      select: {
        id: true,
        filename: true,
        vehicleId: true,
        isHardcoreEligible: true,
        transformationSignature: true,
        cropMethod: true,
        vehicle: {
          select: {
            id: true,
            make: true,
            model: true,
            year: true,
            era: true,
            rarity: true,
            categories: { select: { category: { select: { slug: true } } } },
          },
        },
      },
    }),
    getOrCreateTodaysFeatured().catch(() => null),
    prisma.vehicle.findMany({
      // A stable order keeps the seeded choices below the same on every load.
      orderBy: { id: "asc" },
      select: {
        id: true,
        make: true,
        model: true,
        era: true,
        categories: { select: { category: { select: { slug: true } } } },
      },
    }),
  ]);

  const cotdVehicleId = featured?.vehicleId ?? null;

  const imageMap = new Map(images.map((img) => [img.id, img]));
  const orderedImages = challenge.imageIds
    .map((id) => imageMap.get(id))
    .filter((img): img is NonNullable<typeof img> => !!img);

  const vehiclePool: VehicleForDistractor[] = allVehicles.map((v) => ({
    ...v,
    categorySlugs: v.categories.map((c) => c.category.slug),
  }));
  const vehicleMap = new Map(vehiclePool.map((v) => [v.id, v]));

  const sessionId = savedSession?.id ?? crypto.randomUUID();
  const answerVehicleIds = savedSession?.answerVehicleIds ?? orderedImages.map((img) => img.vehicleId);
  const savedBonuses = savedSession?.roundBonuses as RoundBonus[] | undefined;

  const rounds = orderedImages.map((image, i) => {
    const vehicle = image.vehicle;
    const correct: VehicleForDistractor = vehicleMap.get(answerVehicleIds[i]) ?? {
      ...vehicle,
      categorySlugs: [],
    };
    // Seeded so that reloading can't reveal the answer: with fresh wrong answers each time,
    // the correct one would be the only choice that never changes.
    const random = createSeededRandom(`${sessionId}:${i}`);
    const distractors = selectDistractors(correct, vehiclePool, 3, undefined, random);
    const choices = shuffle([
      { vehicleId: correct.id, label: vehicleLabel(correct) },
      ...distractors.map((d) => ({ vehicleId: d.id, label: vehicleLabel(d) })),
    ], random);

    return {
      roundIndex: i,
      imageId: image.id,
      imageUrl: imageUrl(image.filename, image.vehicleId, image.transformationSignature, image.cropMethod),
      distractors: choices,
      bonusFlags: savedBonuses?.[i] ?? {
        isHardcore: image.isHardcoreEligible,
        isCotd: vehicle.id === cotdVehicleId,
        isRareFind: vehicle.rarity === "rare" || vehicle.rarity === "ultra_rare",
      },
    };
  });

  await savePlayer(playerId);
  if (!savedSession) {
    try {
      await prisma.dailyChallengeSession.create({
        data: {
          id: sessionId,
          playerId,
          challengeId: challenge.id,
          answerVehicleIds,
          roundBonuses: rounds.map((r) => r.bonusFlags),
          roundScores: [],
        },
      });
    } catch (error) {
      // The player started twice at once, such as in two tabs. Both get the session that was saved first.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return GET(request);
      throw error;
    }
  } else if (!savedSession.playerId) {
    await prisma.dailyChallengeSession.update({ where: { id: sessionId }, data: { playerId } });
  }

  const isProduction = process.env.NODE_ENV === "production";
  const response = Response.json({
    sessionId,
    date: targetDate,
    roundScores: savedSession?.roundScores ?? [],
    rounds,
  });
  response.headers.append(
    "Set-Cookie",
    `${cookieName}=${sessionId}; HttpOnly; SameSite=Strict; Max-Age=${PLAYED_COOKIE_MAX_AGE}; Path=/${isProduction ? "; Secure" : ""}`,
  );
  rememberPlayer(response, player);
  return response;
}
