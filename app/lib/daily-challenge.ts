// Server helpers for daily challenge generation and access control.

import { Prisma } from "../generated/prisma/client";
import { prisma } from "./prisma";
import type { DailyChallenge } from "../generated/prisma/client";
import { ROUNDS_PER_GAME } from "./constants";

// Daily challenges now respect the ROUNDS_PER_GAME env var.
const DAILY_CHALLENGE_ROUNDS = ROUNDS_PER_GAME;

export type GenerateResult = {
  created: DailyChallenge[];
  skipped: string[]; // YYYY-MM-DD dates that already had a challenge
};

export function startOfTodayUTC(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function isChallengeAccessible(challenge: Pick<DailyChallenge, "date">): boolean {
  return challenge.date <= startOfTodayUTC();
}

export async function getAccessibleChallengeByDate(date: Date): Promise<DailyChallenge | null> {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const challenge = await prisma.dailyChallenge.findUnique({ where: { date: target } });
  if (!challenge || !isChallengeAccessible(challenge)) return null;
  return challenge;
}

// Picks `count` random active image IDs, optionally excluding a list of IDs.
// Raw SQL is required here because Prisma's ORM layer doesn't expose ORDER BY RANDOM().
export async function pickImageIdsForChallenge(
  count = DAILY_CHALLENGE_ROUNDS,
  excludeIds: string[] = []
): Promise<string[]> {
  const excludeFilter =
    excludeIds.length > 0
      ? Prisma.sql`AND NOT (id = ANY(ARRAY[${Prisma.join(excludeIds)}]::text[]))`
      : Prisma.empty;

  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Image"
    WHERE "isActive" = true ${excludeFilter}
    ORDER BY RANDOM()
    LIMIT ${count}
  `;

  // Throw rather than returning a partial set — a short challenge would silently corrupt the game.
  if (rows.length < count) {
    throw new Error(
      `Not enough active images to generate a challenge (need ${count}, got ${rows.length})`
    );
  }

  return rows.map((row) => row.id);
}

// Creates one DailyChallenge per day in the given range, skipping dates that already have one.
// Returns the list of created challenges and the dates that were skipped.
export async function generateChallengesForRange(
  startDate: Date,
  endDate: Date
): Promise<GenerateResult> {
  const created: DailyChallenge[] = [];
  const skipped: string[] = [];

  // Normalise to UTC midnight so comparisons against DB DateTime values are timezone-safe.
  const start = normalizeToUtcMidnight(startDate);
  const end = normalizeToUtcMidnight(endDate);

  const current = new Date(start);
  while (current <= end) {
    const dateStr = current.toISOString().slice(0, 10);
    const daySnapshot = new Date(current);

    const existing = await prisma.dailyChallenge.findUnique({ where: { date: daySnapshot } });
    if (existing) {
      skipped.push(dateStr);
    } else {
      // Exclude yesterday's images so consecutive days don't share the same cars.
      const prevDay = new Date(daySnapshot);
      prevDay.setUTCDate(prevDay.getUTCDate() - 1);
      const prevChallenge = await prisma.dailyChallenge.findUnique({ where: { date: prevDay } });

      const imageIds = await pickImageIdsForChallenge(
        DAILY_CHALLENGE_ROUNDS,
        prevChallenge?.imageIds ?? []
      );

      try {
        const challenge = await prisma.dailyChallenge.create({
          data: {
            date: daySnapshot,
            imageIds,
            isPublished: true,
          },
        });
        created.push(challenge);
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
          // Lost a race to create this challenge; treat it as skipped so the caller can retry/fetch.
          skipped.push(dateStr);
        } else {
          throw e;
        }
      }
    }

    current.setUTCDate(current.getUTCDate() + 1);
  }

  return { created, skipped };
}

export function normalizeToUtcMidnight(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export async function getChallengeByDate(dateStr: string): Promise<DailyChallenge | null> {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return prisma.dailyChallenge.findUnique({ where: { date } });
}

export async function getOrCreateTodaysChallenge(): Promise<DailyChallenge> {
  const today = normalizeToUtcMidnight(new Date());
  const dateStr = today.toISOString().slice(0, 10);

  const existing = await getChallengeByDate(dateStr);
  if (existing) return existing;

  const { created } = await generateChallengesForRange(today, today);
  if (created.length === 0) {
    // This could happen if another request created it between the findUnique and generate call
    const race = await getChallengeByDate(dateStr);
    if (!race) throw new Error("Failed to get or create daily challenge");
    return race;
  }
  return created[0];
}

export interface DailyStanding {
  rank: number;
  totalPlayers: number;
  topPercent: number;
}

// Rounds up and never goes below 1, so first of 100 is "top 1%" and last is "top 100%".
export function toTopPercent(rank: number, totalPlayers: number): number {
  if (totalPlayers <= 0) return 1;
  return Math.max(1, Math.ceil((rank / totalPlayers) * 100));
}

/** Equal scores are ranked by the time left across correct answers. */
export async function getDailyStanding(
  challengeId: number,
  totalScore: number,
  timeRemainingMs: number,
): Promise<DailyStanding> {
  const [betterCount, totalPlayers] = await Promise.all([
    prisma.dailyChallengeSession.count({
      where: {
        challengeId,
        completedAt: { not: null },
        OR: [{ totalScore: { gt: totalScore } }, { totalScore, timeRemainingMs: { gt: timeRemainingMs } }],
      },
    }),
    prisma.dailyChallengeSession.count({
      where: { challengeId, completedAt: { not: null } },
    }),
  ]);

  const rank = betterCount + 1;
  return { rank, totalPlayers, topPercent: toTopPercent(rank, totalPlayers) };
}
