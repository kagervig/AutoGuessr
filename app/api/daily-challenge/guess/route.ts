// POST /api/daily-challenge/guess
// 1. Validates request body and session state
// 2. Scores the round (base points + applicable bonuses)
// 3A. Returns round score if not the final round
// 3B. Calculates and returns final score including player rank and percentile
// A round that already has a saved score returns that score, so a client can safely
// resend a guess whose response was lost.
import { after } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { awardDaily, tryAward } from "@/app/lib/awards";
import { scoreRound } from "@/app/lib/game";
import { MODE_CONFIG } from "@/app/lib/mode-config";
import { getCardRarity, VEHICLE_SELECT } from "@/app/lib/player-cards";
import { toCardStats } from "@/app/lib/battle-stats";
import { recordImageResult } from "@/app/lib/image-stats";
import { getDailyStanding } from "@/app/lib/daily-challenge";
import {
  GameMode,
  DAILY_DISCOVERY_BONUS,
  DAILY_HARDCORE_BONUS,
  DAILY_RARE_FIND_BONUS,
} from "@/app/lib/constants";

type RoundBonus = { isHardcore: boolean; isCotd: boolean; isRareFind: boolean };
type BonusEntry = { type: "hardcore" | "cotd" | "rareFind"; points: number };

function getBonusesEarned(flags: RoundBonus): BonusEntry[] {
  const bonuses: BonusEntry[] = [];
  if (flags.isHardcore) bonuses.push({ type: "hardcore", points: DAILY_HARDCORE_BONUS });
  if (flags.isCotd) bonuses.push({ type: "cotd", points: DAILY_DISCOVERY_BONUS });
  if (flags.isRareFind) bonuses.push({ type: "rareFind", points: DAILY_RARE_FIND_BONUS });
  return bonuses;
}

export async function POST(request: NextRequest) {
  const body = await request.json() as {
    sessionId: string;
    roundIndex: number;
    vehicleId?: string;
    gaveUp?: boolean;
    timeTakenMs?: number;
  };

  const { sessionId, roundIndex, vehicleId, gaveUp, timeTakenMs } = body;

  // 1. Validate request
  if (!sessionId || roundIndex === undefined || roundIndex === null || (!vehicleId && gaveUp !== true)) {
    return Response.json(
      { error: "sessionId, roundIndex, and either vehicleId or gaveUp are required" },
      { status: 400 }
    );
  }

  const session = await prisma.dailyChallengeSession.findUnique({
    where: { id: sessionId },
    select: {
      answerVehicleIds: true,
      guessVehicleIds: true,
      roundBonuses: true,
      roundScores: true,
      timeRemainingMs: true,
      challengeId: true,
      challenge: { select: { imageIds: true } },
    },
  });

  if (!session) {
    return Response.json({ error: "Session not found" }, { status: 404 });
  }

  if (roundIndex < 0 || roundIndex >= session.answerVehicleIds.length) {
    return Response.json({ error: "Invalid roundIndex" }, { status: 400 });
  }

  const correctVehicleId = session.answerVehicleIds[roundIndex];
  const bonusFlags = (session.roundBonuses as RoundBonus[])[roundIndex];
  const isFinal = roundIndex === session.answerVehicleIds.length - 1;

  if (roundIndex > session.roundScores.length) {
    return Response.json({ error: "Rounds must be guessed in order" }, { status: 400 });
  }

  const answer = await prisma.vehicle.findUnique({
    where: { id: correctVehicleId },
    select: {
      make: true, model: true, year: true, countryOfOrigin: true, rarity: true,
      carStats: VEHICLE_SELECT.carStats,
    },
  });
  const vehicle = answer && {
    make: answer.make,
    model: answer.model,
    year: answer.year,
    countryOfOrigin: answer.countryOfOrigin,
    rarity: getCardRarity(answer),
    stats: answer.carStats && toCardStats(answer.carStats),
  };

  if (roundIndex < session.roundScores.length) {
    const savedScore = session.roundScores[roundIndex];
    const savedCorrect = savedScore > 0;
    const savedTotal = session.roundScores.reduce((sum, s) => sum + s, 0);
    return Response.json({
      correct: savedCorrect,
      correctVehicleId,
      vehicle,
      score: savedScore,
      bonusesEarned: savedCorrect ? getBonusesEarned(bonusFlags) : [],
      isFinal,
      ...(isFinal
        ? { totalScore: savedTotal, ...(await getDailyStanding(session.challengeId, savedTotal, session.timeRemainingMs)) }
        : {}),
    });
  }

  // 2. Score the round
  const isCorrect = vehicleId === correctVehicleId;
  const timeLimitMs = MODE_CONFIG[GameMode.Daily].timeLimitMs;

  const scoring = scoreRound({
    makeCorrect: isCorrect,
    modelCorrect: isCorrect,
    yearDelta: null,
    elapsedMs: timeTakenMs ?? timeLimitMs,
    timeLimitMs,
    mode: GameMode.Daily,
    isDailyDiscovery: false,
  });

  const bonusesEarned = isCorrect ? getBonusesEarned(bonusFlags) : [];
  const bonusTotal = bonusesEarned.reduce((sum, b) => sum + b.points, 0);
  const score = scoring.pointsEarned + bonusTotal;
  const updatedScores = [...session.roundScores, score];
  const totalScore = updatedScores.reduce((sum, s) => sum + s, 0);

  // Only correct answers count, so rushing through wrong ones can't win a tie.
  const roundTimeLeftMs = isCorrect ? timeLimitMs - Math.min(Math.max(timeTakenMs ?? timeLimitMs, 0), timeLimitMs) : 0;
  const timeRemainingMs = session.timeRemainingMs + roundTimeLeftMs;

  // One entry for each round, empty where the player gave up or played before guesses were kept.
  const guessVehicleIds = [...session.roundScores.map((_, i) => session.guessVehicleIds[i] ?? ""), vehicleId ?? ""];

  await prisma.dailyChallengeSession.update({
    where: { id: sessionId },
    data: {
      roundScores: updatedScores,
      timeRemainingMs,
      guessVehicleIds,
      ...(isFinal ? { totalScore, completedAt: new Date() } : {}),
    },
  });

  const imageId = session.challenge.imageIds[roundIndex];
  after(() => recordImageResult(imageId, isCorrect));

  // 3A. Return mid-game result
  if (!isFinal) {
    return Response.json({ correct: isCorrect, correctVehicleId, vehicle, score, bonusesEarned, isFinal: false });
  }

  // 3B. Calculate final score and leaderboard position
  await tryAward(() => awardDaily(sessionId));
  const standing = await getDailyStanding(session.challengeId, totalScore, timeRemainingMs);

  return Response.json({
    correct: isCorrect,
    correctVehicleId,
    vehicle,
    score,
    bonusesEarned,
    isFinal: true,
    totalScore,
    ...standing,
  });
}
