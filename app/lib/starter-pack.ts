// The starter pack: who gets one, dealing it once, and adding its cards to the deck.
import { GrantKind } from "@/app/generated/prisma/enums";
import type { Prisma } from "@/app/generated/prisma/client";
import { FEATURE_FLAG_KEY } from "./feature-flags";
import { isFeatureEnabled } from "./feature-flags-server";
import { type EarnedCard, findWaitingSessionId, isOnItsOwnDay, PHOTO_SELECT, toEarnedCard, VEHICLE_SELECT } from "./player-cards";
import { prisma } from "./prisma";
import { dealStarterCars } from "./starter-deal";

type Transaction = Prisma.TransactionClient;

/** A player has at most one grant with this key. */
const STARTER_KEY = "starter";

const DEALT_SELECT = { ...PHOTO_SELECT, vehicle: { select: VEHICLE_SELECT } } as const;

export interface StarterPack {
  grantId: string;
  cards: EarnedCard[];
}

/** Whether the player has a pack to open: they have finished a daily on its own day and kept their cards from it. */
export async function hasStarterPack(playerId: string | null): Promise<boolean> {
  if (!playerId || !(await isFeatureEnabled(FEATURE_FLAG_KEY.CardBattle))) return false;
  const [grant, dailies] = await Promise.all([
    prisma.cardGrant.findUnique({
      where: { playerId_key: { playerId, key: STARTER_KEY } }, select: { claimedAt: true },
    }),
    prisma.dailyChallengeSession.findMany({
      where: { playerId, completedAt: { not: null } },
      select: { startedAt: true, challenge: { select: { date: true } } },
    }),
  ]);
  if (grant) return grant.claimedAt === null;
  return dailies.some(isOnItsOwnDay) && (await findWaitingSessionId(playerId)) === null;
}

/** The player's unopened pack, dealt the first time it is asked for. Null when they have none. */
export async function getStarterPack(playerId: string): Promise<StarterPack | null> {
  if (!(await hasStarterPack(playerId))) return null;
  return prisma.$transaction(async (tx) => {
    await lockPlayer(tx, playerId);
    const grant = await tx.cardGrant.findUnique({ where: { playerId_key: { playerId, key: STARTER_KEY } } });
    if (grant?.claimedAt) return null;

    const ownedCarIds = await findOwnedCarIds(tx, playerId);
    const saved = grant && (await loadDealt(tx, grant.imageIds, ownedCarIds));
    if (saved) return { grantId: grant.id, cards: saved };

    const imageIds = await deal(tx, ownedCarIds);
    const cards = imageIds && (await loadDealt(tx, imageIds, ownedCarIds));
    if (!cards) {
      console.error("[starter-pack] There aren't enough cars with photos to deal a pack");
      return null;
    }
    const { id } = await tx.cardGrant.upsert({
      where: { playerId_key: { playerId, key: STARTER_KEY } },
      create: { playerId, kind: GrantKind.starter, key: STARTER_KEY, imageIds },
      update: { imageIds },
      select: { id: true },
    });
    return { grantId: id, cards };
  });
}

/** Adds the pack's cards to the deck, once. Returns how many cards the deck then has, or null if it isn't their pack. */
export async function openStarterPack(playerId: string, grantId: string): Promise<number | null> {
  return prisma.$transaction(async (tx) => {
    await lockPlayer(tx, playerId);
    const grant = await tx.cardGrant.findFirst({ where: { id: grantId, playerId, kind: GrantKind.starter } });
    if (!grant) return null;
    if (!grant.claimedAt) {
      const now = new Date();
      const images = await tx.image.findMany({ where: { id: { in: grant.imageIds } }, select: { id: true, vehicleId: true } });
      await tx.playerCard.createMany({
        data: images.map(({ id, vehicleId }) => ({ playerId, vehicleId, imageId: id, grantId, earnedAt: now })),
        skipDuplicates: true, // They can have kept one of these photos from a daily since the pack was dealt.
      });
      await tx.cardGrant.update({ where: { id: grantId }, data: { claimedAt: now } });
    }
    return tx.playerCard.count({ where: { playerId, vehicle: { carStatsId: { not: null } } } });
  });
}

/** Requests from one player take turns, so two at once can't deal or open two packs. */
async function lockPlayer(tx: Transaction, playerId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Player" WHERE id = ${playerId} FOR UPDATE`;
}

async function findOwnedCarIds(tx: Transaction, playerId: string): Promise<string[]> {
  const cards = await tx.playerCard.findMany({
    where: { playerId }, select: { vehicle: { select: { carStatsId: true } } },
  });
  return cards.flatMap(({ vehicle }) => vehicle.carStatsId ?? []);
}

async function deal(tx: Transaction, ownedCarIds: string[]): Promise<string[] | null> {
  const cars = await tx.carStats.findMany({
    where: { cardRarity: { in: ["common", "uncommon"] }, vehicles: { some: { images: { some: { isActive: true } } } } },
    include: { vehicles: { select: { images: { where: { isActive: true }, select: { id: true } } } } },
  });
  const dealt = dealStarterCars(cars, ownedCarIds);
  return dealt && dealt.map(({ vehicles }) => pickRandom(vehicles.flatMap(({ images }) => images)).id);
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/** The pack as it was dealt. Null when a photo has been retired, or the player has got one of its cars since. */
async function loadDealt(tx: Transaction, imageIds: string[], ownedCarIds: string[]): Promise<EarnedCard[] | null> {
  const images = await tx.image.findMany({ where: { id: { in: imageIds } }, select: DEALT_SELECT });
  const imageById = new Map(images.map((image) => [image.id, image]));
  const owned = new Set(ownedCarIds);
  const cards = imageIds.flatMap((id) => {
    const image = imageById.get(id);
    const carId = image?.vehicle.carStatsId;
    return image?.isActive && carId && !owned.has(carId) ? toEarnedCard(image.vehicle, image) : [];
  });
  return cards.length === imageIds.length ? cards : null;
}
