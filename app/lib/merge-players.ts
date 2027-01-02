// Adds what a guest has earned to a player's account, then removes the guest.
import type { Prisma } from "@/app/generated/prisma/client";
import { XpReason } from "@/app/generated/prisma/enums";
import { renameInCommunity } from "./community-names";
import { endUnfinishedBattle } from "./end-battle";
import { getCardsSource, getDailySource, limitGameXp, toDay } from "./xp-rules";

type Transaction = Prisma.TransactionClient;

export async function mergePlayers(tx: Transaction, guestId: string, playerId: string): Promise<void> {
  // One at a time, so signing in twice at once can't count anything twice.
  await tx.$queryRaw`SELECT id FROM "Player" WHERE id IN (${guestId}, ${playerId}) ORDER BY id FOR UPDATE`;
  const repeated = await moveDailies(tx, guestId, playerId);
  await moveGrants(tx, guestId, playerId);
  await moveCards(tx, guestId, playerId, repeated.sessionIds);
  await moveXp(tx, guestId, playerId, repeated.sources);
  await moveBattles(tx, guestId, playerId);
  await tx.gameSession.updateMany({ where: { playerId: guestId }, data: { playerId } });
  await tx.communityIdentification.updateMany({ where: { playerId: guestId }, data: { playerId } });
  await tx.communityVote.updateMany({ where: { playerId: guestId }, data: { playerId } });
  const account = await tx.player.findUnique({ where: { id: playerId }, select: { username: true, usernameKey: true } });
  if (account?.usernameKey && account.username) await renameInCommunity(tx, playerId, account.username);
  await tx.playerStats.deleteMany({ where: { playerId: guestId } });
  await tx.playerDimensionStats.deleteMany({ where: { playerId: guestId } });
  await tx.player.deleteMany({ where: { id: guestId } });
}

/**
 * A daily both of them played counts once, or playing it again as a guest would earn more cards.
 * The player's own is kept, unless only the guest finished it.
 */
async function moveDailies(tx: Transaction, guestId: string, playerId: string) {
  const select = { id: true, challengeId: true, completedAt: true } as const;
  const [guests, players] = await Promise.all([
    tx.dailyChallengeSession.findMany({ where: { playerId: guestId }, select }),
    tx.dailyChallengeSession.findMany({ where: { playerId }, select }),
  ]);
  const ownByChallenge = new Map(players.map((session) => [session.challengeId, session]));
  const repeated = guests.filter((guest) => {
    const own = ownByChallenge.get(guest.challengeId);
    return own && (own.completedAt || !guest.completedAt);
  });
  const repeatedIds = new Set(repeated.map((session) => session.id));
  const moved = guests.filter((guest) => !repeatedIds.has(guest.id));

  const replaced = moved.flatMap((guest) => ownByChallenge.get(guest.challengeId)?.id ?? []);
  await tx.dailyChallengeSession.deleteMany({ where: { id: { in: replaced } } });
  await tx.dailyChallengeSession.updateMany({ where: { id: { in: moved.map(({ id }) => id) } }, data: { playerId } });
  return {
    sessionIds: [...repeatedIds],
    sources: new Set(repeated.flatMap(({ id, challengeId }) => [getDailySource(challengeId), getCardsSource(id)])),
  };
}

/**
 * A reward they both have counts once, or playing as a guest would earn it again. The player's own is kept,
 * unless only the guest has opened theirs. Runs before the cards move, because the other one's cards go with it.
 */
async function moveGrants(tx: Transaction, guestId: string, playerId: string) {
  const select = { id: true, key: true, claimedAt: true } as const;
  const [guests, players] = await Promise.all([
    tx.cardGrant.findMany({ where: { playerId: guestId }, select }),
    tx.cardGrant.findMany({ where: { playerId }, select }),
  ]);
  const ownByKey = new Map(players.map((grant) => [grant.key, grant]));
  const droppedIds = guests.flatMap((guest) => {
    const own = ownByKey.get(guest.key);
    if (!own) return [];
    return own.claimedAt || !guest.claimedAt ? guest.id : own.id;
  });
  await tx.playerCard.deleteMany({ where: { grantId: { in: droppedIds } } });
  await tx.cardGrant.deleteMany({ where: { id: { in: droppedIds } } });
  await tx.cardGrant.updateMany({ where: { playerId: guestId }, data: { playerId } });
}

/** A player has at most one unfinished match, so the guest's ends as a loss if the account has one too. */
async function moveBattles(tx: Transaction, guestId: string, playerId: string) {
  if ((await tx.battle.count({ where: { playerId, endedAt: null } })) > 0) await endUnfinishedBattle(tx, guestId);
  await tx.battle.updateMany({ where: { playerId: guestId }, data: { playerId } });
}

async function moveCards(tx: Transaction, guestId: string, playerId: string, repeatedSessionIds: string[]) {
  const owned = await tx.playerCard.findMany({ where: { playerId }, select: { imageId: true } });
  const ownedPhotoIds = owned.flatMap((card) => card.imageId ?? []);
  await tx.playerCard.updateMany({
    where: {
      playerId: guestId,
      // SQL's NOT IN skips empty values, so those are asked for by name.
      AND: [
        { OR: [{ imageId: null }, { imageId: { notIn: ownedPhotoIds } }] },
        { OR: [{ dailySessionId: null }, { dailySessionId: { notIn: repeatedSessionIds } }] },
      ],
    },
    data: { playerId },
  });
}

async function moveXp(tx: Transaction, guestId: string, playerId: string, repeatedSources: Set<string>) {
  const select = { id: true, source: true, reason: true, amount: true, createdAt: true } as const;
  const [guests, players] = await Promise.all([
    tx.xpEvent.findMany({ where: { playerId: guestId }, orderBy: { createdAt: "asc" }, select }),
    tx.xpEvent.findMany({ where: { playerId }, select }),
  ]);
  const ownSources = new Set(players.map((event) => event.source));
  const gameXpByDay = new Map<string, number>();
  for (const event of players) addGameXp(gameXpByDay, event);

  for (const event of guests) {
    if (ownSources.has(event.source) || repeatedSources.has(event.source)) continue;
    const day = toDay(event.createdAt);
    const amount = event.reason === XpReason.game
      ? limitGameXp(event.amount, gameXpByDay.get(day) ?? 0)
      : event.amount;
    await tx.xpEvent.update({ where: { id: event.id }, data: { playerId, amount } });
    addGameXp(gameXpByDay, { ...event, amount });
  }
}

function addGameXp(byDay: Map<string, number>, event: { reason: XpReason; amount: number; createdAt: Date }) {
  if (event.reason !== XpReason.game) return;
  const day = toDay(event.createdAt);
  byDay.set(day, (byDay.get(day) ?? 0) + event.amount);
}
