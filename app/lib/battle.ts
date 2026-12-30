// Card battle on the server: starting a match, settling its rounds, and reading it back. The browser only sends choices.
import type { Prisma } from "@/app/generated/prisma/client";
import {
  type BattleState, checkPlay, type Match, type MatchCard, type Play, type SavedRound, toBattleState,
} from "./battle-match";
import { type BattleMode, chooseRival, HAND_SIZE, isMatchWon, judgeRound, RIVAL_POOL_SIZE } from "./battle-rules";
import { endUnfinishedBattle } from "./end-battle";
import { FEATURE_FLAG_KEY } from "./feature-flags";
import { isFeatureEnabled } from "./feature-flags-server";
import { PHOTO_SELECT, toEarnedCard, VEHICLE_SELECT } from "./player-cards";
import { lockPlayer } from "./player-lock";
import { prisma } from "./prisma";

type Transaction = Prisma.TransactionClient;

/** Stands in for the photo of a card whose photo was deleted. */
const NO_IMAGE_ID = "";

const CAR_SELECT = {
  id: true, powerHp: true, topSpeedKmh: true, zeroTo100: true, weightKg: true, engineCc: true, marketValueUsd: true,
  numberBuilt: true, ranks: true,
  vehicles: { orderBy: { id: "asc" }, select: VEHICLE_SELECT },
} as const satisfies Prisma.CarStatsSelect;
type Car = Prisma.CarStatsGetPayload<{ select: typeof CAR_SELECT }>;

const IMAGE_SELECT = { ...PHOTO_SELECT, vehicle: { select: VEHICLE_SELECT } } as const;
type Image = Prisma.ImageGetPayload<{ select: typeof IMAGE_SELECT }>;

/** The hand isn't five different cars from the player's deck. */
export class InvalidHandError extends Error {}

/** The card or the stat can't be played. */
export class InvalidPlayError extends Error {}

/** The round has been played another way, such as in a second tab. */
export class OutOfStepError extends Error {
  constructor(readonly battle: BattleState) {
    super("This round isn't the one to play");
  }
}

export interface BattleSummary {
  /** How many different cars the player could put in a hand. */
  carCount: number;
  hasUnfinished: boolean;
}

export interface BattleLobby {
  /** One card for each different car, newest first. */
  cars: MatchCard[];
  unfinished: { id: string; mode: BattleMode; roundsPlayed: number } | null;
}

/** For the homepage. Null while card battle is off. */
export async function getBattleSummary(playerId: string | null): Promise<BattleSummary | null> {
  if (!(await isFeatureEnabled(FEATURE_FLAG_KEY.CardBattle))) return null;
  if (!playerId) return { carCount: 0, hasUnfinished: false };
  const [carCount, unfinishedCount] = await Promise.all([
    countCars(prisma, playerId),
    prisma.battle.count({ where: { playerId, endedAt: null } }),
  ]);
  return { carCount, hasUnfinished: unfinishedCount > 0 };
}

export async function getBattleLobby(playerId: string): Promise<BattleLobby> {
  const [cards, unfinished] = await Promise.all([
    loadNewestCards(prisma, playerId),
    prisma.battle.findFirst({
      where: { playerId, endedAt: null },
      select: { id: true, mode: true, _count: { select: { rounds: { where: { playedAt: { not: null } } } } } },
    }),
  ]);
  return {
    cars: await loadCards(prisma, cards),
    unfinished: unfinished && { id: unfinished.id, mode: unfinished.mode, roundsPlayed: unfinished._count.rounds },
  };
}

/** Starts a match and returns its id. The player's unfinished match, if they have one, ends as a loss. */
export async function startBattle(playerId: string, mode: BattleMode, carIds: string[]): Promise<string> {
  if (carIds.length !== HAND_SIZE || new Set(carIds).size !== HAND_SIZE) {
    throw new InvalidHandError(`A hand is ${HAND_SIZE} different cars`);
  }
  return prisma.$transaction(async (tx) => {
    await lockPlayer(tx, playerId);
    const cards = await loadNewestCards(tx, playerId, carIds);
    if (cards.length !== HAND_SIZE) throw new InvalidHandError("The player doesn't have all of these cars");
    const hand = carIds.flatMap((carId) => cards.filter((card) => card.carId === carId));

    await endUnfinishedBattle(tx, playerId);
    const { id } = await tx.battle.create({
      data: {
        playerId, mode, handCarIds: carIds, handImageIds: hand.map(({ imageId }) => imageId),
        deckSize: await countCars(tx, playerId),
      },
      select: { id: true },
    });
    if (mode === "easy") {
      const [first] = await loadCards(tx, hand.slice(0, 1));
      await tx.battleRound.create({ data: { battleId: id, sequence: 0, ...(await drawRival(tx, first, carIds)) } });
    }
    return id;
  });
}

/** Null when it isn't this player's match. */
export async function getBattle(playerId: string, battleId: string): Promise<BattleState | null> {
  const match = await loadMatch(prisma, playerId, battleId);
  return match && toBattleState(match);
}

/** Settles a round. Sending the same play again changes nothing. Null when it isn't this player's match. */
export async function playRound(playerId: string, battleId: string, play: Play): Promise<BattleState | null> {
  return prisma.$transaction(async (tx) => {
    // Two tabs take turns, so they can't both play the round.
    await tx.$queryRaw`SELECT id FROM "Battle" WHERE id = ${battleId} FOR UPDATE`;
    const match = await loadMatch(tx, playerId, battleId);
    if (!match) return null;

    const check = checkPlay(match, play);
    if (check === "repeated") return toBattleState(match);
    if (check === "out_of_step") throw new OutOfStepError(toBattleState(match));
    if (check === "not_allowed") throw new InvalidPlayError("This card or stat can't be played");

    await settle(tx, match, play);
    const settled = await loadMatch(tx, playerId, battleId);
    return settled && toBattleState(settled);
  });
}

async function settle(tx: Transaction, match: Match, { sequence, carId, stat, call }: Play): Promise<void> {
  const { id: battleId, hand, rounds } = match;
  const card = hand.find(({ id }) => id === carId);
  if (!card) throw new InvalidPlayError("This card isn't in the hand");
  const handIds = hand.map(({ id }) => id);
  const metIds = rounds.map(({ rival }) => rival.id);

  // In Blind the rival suits the card alone. The stat and the call must not affect who it is.
  const open = rounds.find((round) => round.sequence === sequence);
  const drawn = open
    ? { rivalCarId: open.rival.id, rivalImageId: open.rivalImageId }
    : await drawRival(tx, card, [...handIds, ...metIds]);
  const rival = open?.rival ?? (await loadCards(tx, [{ carId: drawn.rivalCarId, imageId: drawn.rivalImageId }]))[0];

  const now = new Date();
  const result = judgeRound(card, rival, stat, call);
  const settled = { carId, stat, call, result, playedAt: now };
  await tx.battleRound.upsert({
    where: { battleId_sequence: { battleId, sequence } },
    create: { battleId, sequence, ...drawn, ...settled },
    update: settled,
  });

  const results = [...rounds.flatMap(({ play }) => play?.result ?? []), result];
  if (results.length === HAND_SIZE) {
    await tx.battle.update({ where: { id: battleId }, data: { isWon: isMatchWon(results), endedAt: now } });
    return;
  }
  if (match.mode === "blind") return;
  const playedIds = new Set([carId, ...rounds.flatMap(({ play }) => play?.carId ?? [])]);
  const nextCard = hand.find(({ id }) => !playedIds.has(id));
  if (!nextCard) throw new Error("The match has a round left but no card to play");
  await tx.battleRound.create({
    data: { battleId, sequence: sequence + 1, ...(await drawRival(tx, nextCard, [...handIds, ...metIds])) },
  });
}

async function drawRival(tx: Transaction, card: MatchCard, excludedIds: string[]) {
  const drawn = await tx.$queryRaw<{ id: string }[]>`
    SELECT c.id FROM "CarStats" c
    WHERE c.id <> ALL(${excludedIds}) AND EXISTS (
      SELECT 1 FROM "Vehicle" v JOIN "Image" i ON i."vehicleId" = v.id WHERE v."carStatsId" = c.id AND i."isActive"
    )
    ORDER BY random() LIMIT ${RIVAL_POOL_SIZE}
  `;
  const candidates = await tx.carStats.findMany({
    where: { id: { in: drawn.map(({ id }) => id) } },
    select: { ...CAR_SELECT, vehicles: { select: { images: { where: { isActive: true }, select: { id: true } } } } },
  });
  const rival = chooseRival(card, candidates, excludedIds);
  if (!rival) throw new Error("There are no cars left to be a rival");
  const photos = rival.vehicles.flatMap(({ images }) => images);
  return { rivalCarId: rival.id, rivalImageId: photos[Math.floor(Math.random() * photos.length)].id };
}

interface CardIds {
  carId: string;
  imageId: string;
}

/** The player's newest card for each different car they have, or for the cars asked for. */
async function loadNewestCards(db: Pick<Transaction, "playerCard">, playerId: string, carIds?: string[]): Promise<CardIds[]> {
  const cards = await db.playerCard.findMany({
    where: { playerId, vehicle: { carStatsId: carIds ? { in: carIds } : { not: null } } },
    orderBy: [{ earnedAt: "desc" }, { id: "asc" }],
    select: { imageId: true, vehicle: { select: { carStatsId: true } } },
  });
  const newest = new Map<string, CardIds>();
  for (const { imageId, vehicle: { carStatsId: carId } } of cards) {
    if (carId && !newest.has(carId)) newest.set(carId, { carId, imageId: imageId ?? NO_IMAGE_ID });
  }
  return [...newest.values()];
}

async function countCars(db: Pick<Transaction, "vehicle">, playerId: string): Promise<number> {
  const cars = await db.vehicle.findMany({
    where: { carStatsId: { not: null }, playerCards: { some: { playerId } } },
    distinct: ["carStatsId"],
    select: { carStatsId: true },
  });
  return cars.length;
}

/** In the order asked for. */
async function loadCards(db: Pick<Transaction, "carStats" | "image">, ids: CardIds[]): Promise<MatchCard[]> {
  const [cars, images] = await Promise.all([
    db.carStats.findMany({ where: { id: { in: ids.map(({ carId }) => carId) } }, select: CAR_SELECT }),
    db.image.findMany({ where: { id: { in: ids.map(({ imageId }) => imageId) } }, select: IMAGE_SELECT }),
  ]);
  const carById = new Map(cars.map((car) => [car.id, car]));
  const imageById = new Map(images.map((image) => [image.id, image]));
  return ids.map(({ carId, imageId }) => {
    const car = carById.get(carId);
    if (!car) throw new Error(`Car ${carId} has no stats`);
    return toMatchCard(car, imageById.get(imageId));
  });
}

function toMatchCard({ vehicles, ...stats }: Car, image: Image | undefined): MatchCard {
  // A photo can be moved to another car after it was dealt.
  const photo = image?.vehicle.carStatsId === stats.id ? image : null;
  const vehicle = photo?.vehicle ?? vehicles.find(({ images }) => images.length > 0) ?? vehicles[0];
  if (!vehicle) throw new Error(`Car ${stats.id} has no vehicles`);
  return { ...stats, card: toEarnedCard(vehicle, photo) };
}

async function loadMatch(
  db: Pick<Transaction, "battle" | "carStats" | "image">, playerId: string, battleId: string,
): Promise<Match | null> {
  const battle = await db.battle.findFirst({
    where: { id: battleId, playerId }, include: { rounds: { orderBy: { sequence: "asc" } } },
  });
  if (!battle) return null;
  const cards = await loadCards(db, [
    ...battle.handCarIds.map((carId, i) => ({ carId, imageId: battle.handImageIds[i] })),
    ...battle.rounds.map(({ rivalCarId, rivalImageId }) => ({ carId: rivalCarId, imageId: rivalImageId })),
  ]);
  const rivals = cards.slice(battle.handCarIds.length);
  return {
    id: battle.id,
    mode: battle.mode,
    isWon: battle.isWon,
    isOver: battle.endedAt !== null,
    hand: cards.slice(0, battle.handCarIds.length),
    rounds: battle.rounds.map(({ sequence, rivalImageId, carId, stat, call, result }, i): SavedRound => ({
      sequence,
      rivalImageId,
      rival: rivals[i],
      play: carId && stat && call && result ? { carId, stat, call, result } : null,
    })),
  };
}
