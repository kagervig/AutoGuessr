// Gives players their XP and badges. Each thing pays once, however many times it is reported.
import { prisma } from "@/app/lib/prisma";
import { BattleResult, XpReason } from "@/app/generated/prisma/enums";
import type { Prisma } from "@/app/generated/prisma/client";
import { findBadge, findEarnedBadges, type BadgeTier, type EarnedBadge } from "./badges";
import { getLevelProgress, type LevelProgress } from "./levels";
import { isOnItsOwnDay } from "./player-cards";
import { loadPlayerFacts } from "./player-facts";
import { lockPlayer } from "./player-lock";
import {
  getBattleSource, getCardsSource, getCommunitySource, getDailySource, getDailyXp, getGameSource, limitGameXp, toDay, XP,
} from "./xp-rules";

/** What one game or daily gave a player, and where it left them. */
export interface Rewards {
  gained: number;
  before: LevelProgress;
  after: LevelProgress;
  badges: EarnedBadge[];
}

/** A finished daily. One from the archive pays like any other game. */
export async function awardDaily(sessionId: string): Promise<void> {
  const session = await prisma.dailyChallengeSession.findUnique({
    where: { id: sessionId },
    select: {
      playerId: true, challengeId: true, startedAt: true, completedAt: true, roundScores: true,
      challenge: { select: { date: true } },
    },
  });
  if (!session?.playerId || !session.completedAt) return;
  const source = getDailySource(session.challengeId);
  const rightCount = session.roundScores.filter((score) => score > 0).length;
  if (isOnItsOwnDay(session)) await giveXp(session.playerId, XpReason.daily, source, getDailyXp(rightCount));
  else await giveGameXp(session.playerId, source, rightCount);
  await awardBadges(session.playerId, source);
}

export async function awardCards(playerId: string, sessionId: string, cardCount: number): Promise<void> {
  const source = getCardsSource(sessionId);
  await giveXp(playerId, XpReason.cards, source, XP.newCard * cardCount);
  await awardBadges(playerId, source);
}

export async function awardGame(gameId: string): Promise<void> {
  const session = await prisma.gameSession.findUnique({
    where: { id: gameId },
    select: { playerId: true, endedAt: true, rounds: { select: { guess: { select: { isCorrect: true } } } } },
  });
  if (!session?.playerId || !session.endedAt) return;
  const source = getGameSource(gameId);
  await giveGameXp(session.playerId, source, session.rounds.filter((round) => round.guess?.isCorrect).length);
  await awardBadges(session.playerId, source);
}

/** A finished match. Each round won counts as a right answer, inside the day's limit for games. */
export async function awardBattle(battleId: string): Promise<void> {
  const battle = await prisma.battle.findUnique({
    where: { id: battleId },
    select: { playerId: true, endedAt: true, rounds: { where: { result: BattleResult.win }, select: { sequence: true } } },
  });
  if (!battle?.endedAt) return;
  const source = getBattleSource(battleId);
  await giveGameXp(battle.playerId, source, battle.rounds.length);
  await awardBadges(battle.playerId, source);
}

/** Rewards everyone who named a community car correctly, once an admin has published it. */
export async function awardIdentifications(stagingImageId: string, car: { make: string; model: string }): Promise<void> {
  const right = await prisma.communityIdentification.findMany({
    where: {
      stagingImageId,
      playerId: { not: null },
      suggestedMake: { equals: car.make, mode: "insensitive" },
      suggestedModel: { equals: car.model, mode: "insensitive" },
    },
    select: { playerId: true },
  });
  const source = getCommunitySource(stagingImageId);
  for (const playerId of new Set(right.map((identification) => identification.playerId))) {
    if (!playerId) continue;
    await giveXp(playerId, XpReason.community, source, XP.identifiedCar);
    await awardBadges(playerId, source);
  }
}

/** Runs an award without letting a failure spoil the game that earned it. */
export async function tryAward(award: () => Promise<void>): Promise<void> {
  try {
    await award();
  } catch (error) {
    console.error("[awards] Couldn't give a reward:", error);
  }
}

export async function awardBadges(playerId: string, source: string | null): Promise<void> {
  const earned = findEarnedBadges(await loadPlayerFacts(playerId));
  await prisma.playerBadge.createMany({
    data: earned.map(({ id, tier }) => ({ playerId, badgeId: id, tier, source })),
    skipDuplicates: true,
  });
}

/** Null when the player got nothing for it, or it was somebody else's. */
export async function getRewards(playerId: string, source: string): Promise<Rewards | null> {
  const event = await prisma.xpEvent.findUnique({ where: { playerId_source: { playerId, source } } });
  if (!event) return null;
  const [{ _sum }, badges] = await Promise.all([
    prisma.xpEvent.aggregate({ where: { playerId, createdAt: { lte: event.createdAt } }, _sum: { amount: true } }),
    prisma.playerBadge.findMany({ where: { playerId, source }, select: { badgeId: true, tier: true } }),
  ]);
  const total = _sum.amount ?? 0;
  return {
    gained: event.amount,
    before: getLevelProgress(total - event.amount),
    after: getLevelProgress(total),
    badges: badges.map(({ badgeId, tier }) => ({ id: badgeId, tier: tier as BadgeTier })),
  };
}

/** What the player's newest cards gave them, in a few words. */
export async function describeCardRewards(playerId: string): Promise<string | null> {
  const newest = await prisma.xpEvent.findFirst({
    where: { playerId, reason: XpReason.cards }, orderBy: { createdAt: "desc" }, select: { source: true },
  });
  const rewards = newest && (await getRewards(playerId, newest.source));
  if (!rewards) return null;
  const names = new Set(rewards.badges.flatMap(({ id }) => findBadge(id)?.name ?? []));
  return [
    `+${rewards.gained} XP`,
    ...(rewards.after.level > rewards.before.level ? [`Level ${rewards.after.level}`] : []),
    ...(names.size > 0 ? [`New badge: ${[...names].join(", ")}`] : []),
  ].join(" · ");
}

async function giveXp(
  playerId: string, reason: XpReason, source: string, amount: number, db: Pick<Prisma.TransactionClient, "xpEvent"> = prisma,
): Promise<void> {
  await db.xpEvent.createMany({ data: [{ playerId, reason, source, amount }], skipDuplicates: true });
}

async function giveGameXp(playerId: string, source: string, rightCount: number): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // Games ending together wait for each other, so they can't go over the day's limit between them.
    await lockPlayer(tx, playerId);
    const { _sum } = await tx.xpEvent.aggregate({
      where: { playerId, reason: XpReason.game, createdAt: { gte: new Date(`${toDay(new Date())}T00:00:00Z`) } },
      _sum: { amount: true },
    });
    await giveXp(playerId, XpReason.game, source, limitGameXp(XP.rightAnswer * rightCount, _sum.amount ?? 0), tx);
  });
}
