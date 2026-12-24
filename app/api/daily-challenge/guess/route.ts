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
import { scoreRound, TIME_LIMITS } from "@/app/lib/game";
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
      roundBonuses: true,
      roundScores: true,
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

  if (roundIndex < session.roundScores.length) {
    const savedScore = session.roundScores[roundIndex];
    const savedCorrect = savedScore > 0;
    const savedTotal = session.roundScores.reduce((sum, s) => sum + s, 0);
    return Response.json({
      correct: savedCorrect,
      correctVehicleId,
      score: savedScore,
      bonusesEarned: savedCorrect ? getBonusesEarned(bonusFlags) : [],
      isFinal,
      ...(isFinal
        ? { totalScore: savedTotal, ...(await getDailyStanding(session.challengeId, savedTotal)) }
        : {}),
    });
  }

  if (roundIndex > session.roundScores.length) {
    return Response.json({ error: "Rounds must be guessed in order" }, { status: 400 });
  }

  // 2. Score the round
  const isCorrect = vehicleId === correctVehicleId;
  const timeLimitMs = TIME_LIMITS[GameMode.Daily];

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

  await prisma.dailyChallengeSession.update({
    where: { id: sessionId },
    data: {
      roundScores: updatedScores,
      ...(isFinal ? { totalScore, completedAt: new Date() } : {}),
    },
  });

  const imageId = session.challenge.imageIds[roundIndex];
  after(() => {
    prisma.imageStats
      .findUnique({ where: { imageId }, select: { correctGuesses: true, incorrectGuesses: true } })
      .then((existing) => {
        const prevCorrect = existing?.correctGuesses ?? 0;
        const prevIncorrect = existing?.incorrectGuesses ?? 0;
        const newCorrect = prevCorrect + (isCorrect ? 1 : 0);
        const newIncorrect = prevIncorrect + (isCorrect ? 0 : 1);
        const newCorrectRatio =
          newCorrect + newIncorrect === 0 ? 1.0 : newCorrect / (newCorrect + newIncorrect);
        return prisma.imageStats.upsert({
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

  // 3A. Return mid-game result
  if (!isFinal) {
    return Response.json({ correct: isCorrect, correctVehicleId, score, bonusesEarned, isFinal: false });
  }

  // 3B. Calculate final score and leaderboard position
  const standing = await getDailyStanding(session.challengeId, totalScore);

  return Response.json({
    correct: isCorrect,
    correctVehicleId,
    score,
    bonusesEarned,
    isFinal: true,
    totalScore,
    ...standing,
  });
}
