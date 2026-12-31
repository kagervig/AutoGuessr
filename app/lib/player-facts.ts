// Gathers what a player has done, for judging their badges and streak.
import { prisma } from "@/app/lib/prisma";
import { XpReason } from "@/app/generated/prisma/enums";
import type { PlayerFacts } from "./badges";
import { GameMode } from "./constants";
import { HIGHER_LOWER } from "./mode-config";
import { getDeckBook, isOnItsOwnDay } from "./player-cards";
import { getStreaks, type Streaks } from "./streaks";
import { toDay } from "./xp-rules";

const QUICK_ANSWER_MS = 3000;

interface AnswerCount {
  make: string;
  decade: number;
  right: number;
  quick: number;
}

export async function loadStreaks(playerId: string): Promise<Streaks> {
  const dailies = await loadDailies(playerId);
  return getStreaks(getPlayedDays(dailies), toDay(new Date()));
}

export async function loadPlayerFacts(playerId: string): Promise<PlayerFacts> {
  const [dailies, book, cards, answers, cleanHardcoreGames, bestScores, confirmedCars] = await Promise.all([
    loadDailies(playerId),
    getDeckBook(playerId),
    prisma.playerCard.findMany({
      where: { playerId, vehicle: { carStatsId: { not: null } } },
      select: { vehicle: { select: { year: true, carStats: { select: { cardRarity: true } } } } },
    }),
    countAnswers(playerId),
    prisma.gameSession.count({
      where: {
        playerId, mode: GameMode.Hardcore, endedAt: { not: null },
        rounds: { some: {}, every: { guess: { is: { isCorrect: true } } } },
      },
    }),
    prisma.gameSession.groupBy({
      by: ["mode"],
      where: { playerId, endedAt: { not: null }, mode: { in: [GameMode.TimeAttack, GameMode.HigherLower] } },
      _max: { finalScore: true },
    }),
    prisma.xpEvent.count({ where: { playerId, reason: XpReason.community } }),
  ]);
  const allAnswers = [...answers, ...(await countDailyAnswers(dailies))];
  const getBestScore = (mode: GameMode) => bestScores.find((best) => best.mode === mode)?._max.finalScore ?? 0;

  return {
    cardCount: cards.length,
    hasEveryCar: book.total > 0 && book.owned === book.total,
    completeSets: book.sets.filter((set) => set.owned === set.total).length,
    cardDecades: new Set(cards.map(({ vehicle }) => toDecade(vehicle.year))).size,
    ultraRareCards: cards.filter(({ vehicle }) => vehicle.carStats?.cardRarity === "ultra_rare").length,
    dailies: dailies.length,
    bestStreak: getStreaks(getPlayedDays(dailies), toDay(new Date())).best,
    perfectDailies: dailies.filter(({ roundScores }) => roundScores.length > 0 && roundScores.every(isRight)).length,
    dailiesWithNoneRight: dailies.filter(({ roundScores }) => !roundScores.some(isRight)).length,
    cleanHardcoreGames,
    quickAnswers: answers.reduce((sum, { quick }) => sum + quick, 0),
    bestMaker: findLargestTotal(allAnswers, ({ make }) => make),
    bestDecade: findLargestTotal(allAnswers, ({ decade }) => decade),
    longestHigherLower: toStreakLength(getBestScore(GameMode.HigherLower)),
    bestTimeAttack: getBestScore(GameMode.TimeAttack),
    confirmedCars,
  };
}

const isRight = (score: number) => score > 0;
const toDecade = (year: number) => Math.floor(year / 10) * 10;

type Daily = Awaited<ReturnType<typeof loadDailies>>[number];

function loadDailies(playerId: string) {
  return prisma.dailyChallengeSession.findMany({
    where: { playerId, completedAt: { not: null } },
    select: { startedAt: true, roundScores: true, answerVehicleIds: true, challenge: { select: { date: true } } },
  });
}

/** Dailies from the archive don't count towards a streak. */
function getPlayedDays(dailies: Daily[]): string[] {
  return dailies.filter(isOnItsOwnDay).map(({ challenge }) => toDay(challenge.date));
}

/** Higher or Lower is left out, because picking the older car doesn't mean knowing it. */
function countAnswers(playerId: string): Promise<AnswerCount[]> {
  return prisma.$queryRaw<AnswerCount[]>`
    SELECT v.make, (v.year / 10) * 10 AS decade, COUNT(*)::int AS right,
      (COUNT(*) FILTER (WHERE g."timeTakenMs" < ${QUICK_ANSWER_MS} AND s.mode <> 'time_attack'))::int AS quick
    FROM "Guess" g
    JOIN "Round" r ON r.id = g."roundId"
    JOIN "GameSession" s ON s.id = r."gameId"
    JOIN "Image" i ON i.id = r."imageId"
    JOIN "Vehicle" v ON v.id = i."vehicleId"
    WHERE s."playerId" = ${playerId} AND g."isCorrect" AND s.mode <> 'higher_lower'
    GROUP BY v.make, decade
  `;
}

async function countDailyAnswers(dailies: Daily[]): Promise<AnswerCount[]> {
  const rightIds = dailies.flatMap(({ answerVehicleIds, roundScores }) =>
    answerVehicleIds.filter((_, i) => isRight(roundScores[i] ?? 0)),
  );
  const vehicles = await prisma.vehicle.findMany({
    where: { id: { in: [...new Set(rightIds)] } },
    select: { id: true, make: true, year: true },
  });
  const vehicleById = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  return rightIds.flatMap((id) => {
    const vehicle = vehicleById.get(id);
    return vehicle ? [{ make: vehicle.make, decade: toDecade(vehicle.year), right: 1, quick: 0 }] : [];
  });
}

function findLargestTotal<Key>(answers: AnswerCount[], getKey: (answer: AnswerCount) => Key): number {
  const totals = new Map<Key, number>();
  for (const answer of answers) totals.set(getKey(answer), (totals.get(getKey(answer)) ?? 0) + answer.right);
  return Math.max(0, ...totals.values());
}

/** Each right pair pays more than the last, so the score gives away how many there were. */
export function toStreakLength(score: number): number {
  const steps = score / HIGHER_LOWER.pointsPerStreak;
  return Math.floor((Math.sqrt(8 * steps + 1) - 1) / 2);
}
