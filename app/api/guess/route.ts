import { after } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { fuzzyMatch, scoreRound, TIME_LIMITS } from "@/app/lib/game";
import { GameMode } from "@/app/lib/constants";

const COTD_HISTORY_DAYS = 180;
const SECONDS_PER_DAY = 24 * 60 * 60;

export async function POST(request: NextRequest) {
  const body = await request.json();
  const {
    roundId,
    rawInput,
    guessedVehicleId,
    guessedMake,
    guessedModel,
    guessedYear,
    timeTakenMs,
    zoomLevelAtGuess,
    panelsRevealed,
  } = body as {
    roundId: string;
    rawInput: string;
    guessedVehicleId?: string;
    guessedMake?: string;
    guessedModel?: string;
    guessedYear?: number;
    timeTakenMs?: number;
    zoomLevelAtGuess?: number;
    panelsRevealed?: number;
  };

  if (!roundId) {
    return Response.json({ error: "roundId is required" }, { status: 400 });
  }

  const round = await prisma.round.findUnique({
    where: { id: roundId },
    include: {
      guess: true,
      session: { select: { mode: true, sessionToken: true, featuredVehicleIdAtStart: true } },
      image: {
        select: {
          id: true,
          vehicleId: true,
          vehicle: {
            select: {
              make: true,
              model: true,
              year: true,
              aliases: { select: { alias: true, aliasType: true } },
            },
          },
        },
      },
    },
  });

  if (!round) {
    return Response.json({ error: "Round not found" }, { status: 404 });
  }

  const cookie = request.cookies.get(`st_${round.gameId}`)?.value;
  if (!cookie || cookie !== round.session.sessionToken) {
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }

  const vehicle = round.image.vehicle;

  // A repeated guess gets the saved result, so a client can safely resend one whose response was lost.
  if (round.guess) {
    const saved = round.guess;
    return Response.json({
      guessId: saved.id,
      makeMatch: saved.makePoints > 0,
      modelMatch: saved.modelPoints > 0,
      partialCredit: saved.partialCredit,
      yearDelta: saved.yearDelta,
      vehicle: { make: vehicle.make, model: vehicle.model, year: vehicle.year },
      makePoints: saved.makePoints,
      modelPoints: saved.modelPoints,
      yearBonus: saved.yearBonus,
      timeBonus: saved.timeBonus,
      modeMultiplier: saved.modeMultiplier,
      dailyDiscoveryBonus: saved.dailyDiscoveryBonus,
      proBonus: saved.proBonus,
      pointsEarned: saved.pointsEarned,
      dailyDiscoveryAwarded: saved.dailyDiscoveryBonus > 0,
    });
  }

  const mode = round.session.mode as unknown as GameMode;

  let makeMatch: boolean;
  let modelMatch: boolean;
  let partialCredit: number;
  let yearDelta: number | null = null;

  if (guessedVehicleId) {
    // Easy/practice mode: direct vehicle ID comparison
    const isMatch = guessedVehicleId === round.image.vehicleId;
    makeMatch = isMatch;
    modelMatch = isMatch;
    partialCredit = isMatch ? 2 : 0;
  } else if (guessedMake || guessedModel) {
    const makeAliases = vehicle.aliases
      .filter((a) => a.aliasType === "make" || a.aliasType === "full")
      .map((a) => a.alias);

    const modelAliases = vehicle.aliases
      .filter((a) => a.aliasType === "model" || a.aliasType === "full" || a.aliasType === "nickname")
      .map((a) => a.alias);

    makeMatch = fuzzyMatch(guessedMake ?? "", vehicle.make, makeAliases);
    modelMatch = fuzzyMatch(guessedModel ?? "", vehicle.model, modelAliases);
    partialCredit = makeMatch && modelMatch ? 2 : makeMatch ? 1 : 0;

    if (guessedYear !== undefined && guessedYear !== null) {
      yearDelta = Math.abs(guessedYear - vehicle.year);
    }
  } else {
    // Timeout — no answer given
    makeMatch = false;
    modelMatch = false;
    partialCredit = 0;
  }

  const timeLimitMs = round.timeLimitMs ?? TIME_LIMITS[mode] ?? TIME_LIMITS.standard;

  const isCorrect = makeMatch && modelMatch;
  const isDailyDiscovery =
    isCorrect &&
    !!round.session.featuredVehicleIdAtStart &&
    round.image.vehicleId === round.session.featuredVehicleIdAtStart;

  const scoring = scoreRound({
    makeCorrect: makeMatch,
    modelCorrect: modelMatch,
    yearDelta,
    elapsedMs: timeTakenMs ?? timeLimitMs,
    timeLimitMs,
    mode,
    panelsRevealed,
    isDailyDiscovery,
  });

  const proBonus = isCorrect ? round.proBonus : 0;
  const totalPointsEarned = scoring.pointsEarned + proBonus;
  const imageId = round.image.id;

  const guess = await prisma.guess.create({
    data: {
      roundId,
      rawInput: rawInput ?? "",
      guessedVehicleId: guessedVehicleId ?? null,
      isCorrect,
      partialCredit,
      yearDelta,
      timeTakenMs: timeTakenMs ?? null,
      zoomLevelAtGuess: zoomLevelAtGuess ?? null,
      makePoints: scoring.makePoints,
      modelPoints: scoring.modelPoints,
      yearBonus: scoring.yearBonus,
      timeBonus: scoring.timeBonus,
      proBonus,
      dailyDiscoveryBonus: scoring.dailyDiscoveryBonus,
      modeMultiplier: scoring.modeMultiplier,
      pointsEarned: totalPointsEarned,
    },
  });

  after(() => {
    prisma.imageStats.findUnique({
      where: { imageId },
      select: { correctGuesses: true, incorrectGuesses: true },
    }).then((existing) => {
      const prevCorrect = existing?.correctGuesses ?? 0;
      const prevIncorrect = existing?.incorrectGuesses ?? 0;
      const newCorrect = prevCorrect + (isCorrect ? 1 : 0);
      const newIncorrect = prevIncorrect + (isCorrect ? 0 : 1);
      const newCorrectRatio = newCorrect + newIncorrect === 0 ? 1.0 : newCorrect / (newCorrect + newIncorrect);
      prisma.imageStats.upsert({
        where: { imageId },
        update: isCorrect
          ? { correctGuesses: { increment: 1 }, totalServes: { increment: 1 }, correctRatio: newCorrectRatio }
          : { incorrectGuesses: { increment: 1 }, totalServes: { increment: 1 }, correctRatio: newCorrectRatio },
        create: {
          imageId,
          correctGuesses: isCorrect ? 1 : 0,
          incorrectGuesses: isCorrect ? 0 : 1,
          totalServes: 1,
          correctRatio: isCorrect ? 1.0 : 0.0,
        },
      });
    });
  });

  const response = Response.json({
    guessId: guess.id,
    makeMatch,
    modelMatch,
    partialCredit,
    yearDelta,
    vehicle: { make: vehicle.make, model: vehicle.model, year: vehicle.year },
    ...scoring,
    proBonus,
    pointsEarned: totalPointsEarned,
    dailyDiscoveryAwarded: isDailyDiscovery,
  });

  if (isDailyDiscovery) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const existing = request.cookies.get("cotd_found_dates")?.value;
    const dates: string[] = existing ? JSON.parse(existing) : [];
    if (!dates.includes(todayStr)) {
      dates.unshift(todayStr);
      // Rolling 180-day window
      const trimmed = dates.slice(0, COTD_HISTORY_DAYS);
      const isProduction = process.env.NODE_ENV === "production";
      response.headers.append(
        "Set-Cookie",
        `cotd_found_dates=${encodeURIComponent(JSON.stringify(trimmed))}; SameSite=Lax; Path=/; Max-Age=${COTD_HISTORY_DAYS * SECONDS_PER_DAY}${isProduction ? "; Secure" : ""}`,
      );
    }
  }

  return response;
}
