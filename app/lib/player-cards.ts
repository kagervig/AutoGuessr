// The cards players keep: which ones a finished daily offers, saving their picks, and reading their deck.
import type { Prisma } from "@/app/generated/prisma/client";
import type { CardVehicle } from "@/app/_hooks/useDailyChallengeSession";
import type { BattleSummary } from "./battle";
import { toCardStats } from "./battle-stats";
import { CARDS_PER_DAILY } from "./card-reward-rules";
import { toCountryLabel } from "./countries";
import { startOfTodayUTC } from "./daily-challenge";
import { buildDeckBook, type DeckBook, type DeckSet } from "./deck-book";
import { imageUrl } from "./game";
import { prisma } from "./prisma";
import { groupBy } from "./utils";

const NEWEST_CARD_COUNT = 5;
// Enough to look past older dailies, which give no cards, finished since the last one that does.
const RECENT_SESSION_COUNT = 20;

type Database = Pick<Prisma.TransactionClient, "dailyChallengeSession" | "vehicle" | "playerCard">;

/** A card as the browser draws it. */
export interface EarnedCard {
  vehicle: CardVehicle;
  imageUrl: string;
}

export type PickStatus = "offered" | "owned" | "missed";

export interface PickRound extends EarnedCard {
  roundIndex: number;
  status: PickStatus;
  /** Shared by every photo of the car. */
  carId: string;
  /** Whether the player has no photo of this car yet. */
  isNewCar: boolean;
  /** The set this car belongs to in the player's deck. */
  set: Pick<DeckSet, "name" | "owned" | "total"> | null;
}

export interface PickState {
  sessionId: string;
  rounds: PickRound[];
  /** How many cards the player must choose. 0 when there is nothing to choose from. */
  pickCount: number;
  /** The cards already saved from this daily, or null while the player can still pick. */
  picked: EarnedCard[] | null;
}

export interface DeckStatus {
  count: number;
  today: "open" | "waiting" | "done";
  newest: EarnedCard[];
}

/** The deck's status, and what else is waiting for the player. */
export interface DeckSummary extends DeckStatus {
  hasStarterPack: boolean;
  /** Null while card battle is off. */
  battle: BattleSummary | null;
}

/** The player asked for cards that this daily doesn't offer, or for the wrong number of them. */
export class InvalidPickError extends Error {}

export const PHOTO_SELECT = {
  id: true,
  vehicleId: true,
  filename: true,
  isActive: true,
  transformationSignature: true,
  cropMethod: true,
} as const;
type Photo = Prisma.ImageGetPayload<{ select: typeof PHOTO_SELECT }>;

export const VEHICLE_SELECT = {
  id: true,
  make: true,
  model: true,
  year: true,
  countryOfOrigin: true,
  rarity: true,
  carStatsId: true,
  carStats: {
    select: {
      cardRarity: true,
      powerHp: true, topSpeedKmh: true, zeroTo100: true, weightKg: true, marketValueUsd: true, numberBuilt: true,
    },
  },
  images: { where: { isActive: true }, orderBy: { id: "asc" }, take: 1, select: PHOTO_SELECT },
} as const satisfies Prisma.VehicleSelect;
type Vehicle = Prisma.VehicleGetPayload<{ select: typeof VEHICLE_SELECT }>;

const SESSION_SELECT = {
  id: true,
  playerId: true,
  answerVehicleIds: true,
  roundScores: true,
  startedAt: true,
  completedAt: true,
  cardsPickedAt: true,
  challenge: { select: { date: true, imageIds: true } },
} as const;
type Session = Prisma.DailyChallengeSessionGetPayload<{ select: typeof SESSION_SELECT }>;

/** Cars without stats have no card. */
const HAS_CARD = { carStatsId: { not: null } } as const satisfies Prisma.VehicleWhereInput;

const CARD_SELECT = { vehicle: { select: VEHICLE_SELECT }, image: { select: PHOTO_SELECT } } as const;

/** Only a daily started on its own day gives cards, so nobody can fill a deck from the archive. */
export function isOnItsOwnDay({ startedAt, challenge }: { startedAt: Date; challenge: { date: Date } }): boolean {
  return startedAt.toISOString().slice(0, 10) === challenge.date.toISOString().slice(0, 10);
}

/** The photo can be retired or moved to another car after the card is earned, so the car's own photo stands in. */
function choosePhoto(vehicle: Vehicle, photo: Photo | null | undefined): Photo | null {
  if (photo?.isActive && photo.vehicleId === vehicle.id) return photo;
  return vehicle.images[0] ?? null;
}

function toPhotoUrl(vehicle: Vehicle, photo: Photo | null): string {
  if (!photo) return "";
  return imageUrl(photo.filename, vehicle.id, photo.transformationSignature, photo.cropMethod);
}

export function toEarnedCard(vehicle: Vehicle, photo: Photo | null | undefined): EarnedCard {
  const { make, model, year, countryOfOrigin } = vehicle;
  return {
    vehicle: {
      make, model, year,
      countryOfOrigin: toCountryLabel(countryOfOrigin) ?? countryOfOrigin,
      rarity: getCardRarity(vehicle),
      stats: vehicle.carStats && toCardStats(vehicle.carStats),
    },
    imageUrl: toPhotoUrl(vehicle, choosePhoto(vehicle, photo)),
  };
}

/** The guessing games keep their own rarity, which is all that a car without stats has. */
export function getCardRarity({ carStats, rarity }: { carStats: { cardRarity: Vehicle["rarity"] } | null; rarity: Vehicle["rarity"] }): Vehicle["rarity"] {
  return carStats?.cardRarity ?? rarity;
}

interface LoadedRound extends Omit<PickRound, "set" | "isNewCar"> {
  vehicleId: string;
  imageId: string;
}

/** One entry for each photo in the daily. One that comes up twice counts once, as the round the player got right. */
async function loadRounds(db: Database, playerId: string, session: Session): Promise<LoadedRound[]> {
  const { answerVehicleIds, roundScores } = session;
  const [vehicles, owned] = await Promise.all([
    db.vehicle.findMany({
      where: { id: { in: answerVehicleIds } },
      select: { ...VEHICLE_SELECT, images: { select: PHOTO_SELECT, orderBy: { id: "asc" } } },
    }),
    db.playerCard.findMany({ where: { playerId }, select: { imageId: true } }),
  ]);
  const vehicleById = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  const ownedIds = new Set(owned.map((card) => card.imageId));
  const shownIds = new Set(session.challenge.imageIds);

  const rounds = new Map<string, LoadedRound>();
  answerVehicleIds.forEach((vehicleId, roundIndex) => {
    const vehicle = vehicleById.get(vehicleId);
    if (!vehicle?.carStatsId) return;
    // Rounds can be out of step with the challenge's photos, so the photo has to be one of this car.
    const shown = vehicle.images.find((image) => image.id === session.challenge.imageIds[roundIndex])
      ?? vehicle.images.find((image) => shownIds.has(image.id));
    const active = { ...vehicle, images: vehicle.images.filter((image) => image.isActive) };
    const photo = choosePhoto(active, shown);
    if (!photo) return;
    const isRight = roundScores[roundIndex] > 0;
    const known = rounds.get(photo.id);
    if (known && (known.status !== "missed" || !isRight)) return;
    rounds.set(photo.id, {
      ...toEarnedCard(active, photo),
      vehicleId,
      imageId: photo.id,
      carId: vehicle.carStatsId,
      roundIndex,
      status: !isRight ? "missed" : ownedIds.has(photo.id) ? "owned" : "offered",
    });
  });
  return [...rounds.values()];
}

function countPicks(rounds: LoadedRound[]): number {
  return Math.min(CARDS_PER_DAILY, rounds.filter((round) => round.status === "offered").length);
}

async function loadPicked(db: Database, playerId: string, sessionId: string): Promise<EarnedCard[]> {
  const cards = await db.playerCard.findMany({
    where: { playerId, dailySessionId: sessionId },
    orderBy: { id: "asc" },
    select: CARD_SELECT,
  });
  return cards.map(({ vehicle, image }) => toEarnedCard(vehicle, image));
}

/** What a daily offers its player. Null when it isn't theirs, isn't finished, or gives no cards. */
export async function getPickState(playerId: string, sessionId: string): Promise<PickState | "unfinished" | null> {
  const session = await prisma.dailyChallengeSession.findUnique({ where: { id: sessionId }, select: SESSION_SELECT });
  if (!session || session.playerId !== playerId || !isOnItsOwnDay(session)) return null;
  if (!session.completedAt) return "unfinished";
  const [rounds, book] = await Promise.all([loadRounds(prisma, playerId, session), getDeckBook(playerId)]);
  const placeByCar = new Map(
    book.pages.flatMap((page) => page.pockets.map(({ car }) => [car.id, { car, set: book.sets[page.setIndex] }] as const)),
  );
  return {
    sessionId,
    rounds: rounds.map(({ vehicle, carId, imageUrl: url, roundIndex, status }) => {
      const place = placeByCar.get(carId);
      return {
        vehicle, imageUrl: url, roundIndex, status, carId,
        isNewCar: !place?.car.cards.length,
        set: place?.set ?? null,
      };
    }),
    pickCount: session.cardsPickedAt ? 0 : countPicks(rounds),
    picked: session.cardsPickedAt ? await loadPicked(prisma, playerId, sessionId) : null,
  };
}

/** Saves the player's picks, all or nothing. Null when there is nothing left to claim. */
export async function claimCards(
  playerId: string, sessionId: string, roundIndexes: number[],
): Promise<EarnedCard[] | null> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    // Only one request can turn null into a date, so a second tab or a double tap gets 0 here.
    const claim = await tx.dailyChallengeSession.updateMany({
      where: { id: sessionId, playerId, completedAt: { not: null }, cardsPickedAt: null },
      data: { cardsPickedAt: now },
    });
    if (claim.count === 0) return null;

    const session = await tx.dailyChallengeSession.findUniqueOrThrow({ where: { id: sessionId }, select: SESSION_SELECT });
    if (!isOnItsOwnDay(session)) throw new InvalidPickError("This daily gives no cards");
    const rounds = await loadRounds(tx, playerId, session);
    const wanted = new Set(roundIndexes);
    const chosen = rounds.filter((round) => round.status === "offered" && wanted.has(round.roundIndex));
    if (chosen.length === 0 || chosen.length !== wanted.size || chosen.length !== countPicks(rounds)) {
      throw new InvalidPickError("These cards can't be picked"); // Undoes the claim
    }
    await tx.playerCard.createMany({
      data: chosen.map(({ vehicleId, imageId }) => ({
        playerId, vehicleId, imageId, dailySessionId: sessionId, earnedAt: now,
      })),
    });
    return chosen.map(({ vehicle, imageUrl: url }) => ({ vehicle, imageUrl: url }));
  });
}

/** The daily whose cards the player still has to choose: their newest finished one, if it has any to offer. */
export async function findWaitingSessionId(playerId: string): Promise<string | null> {
  const recent = await prisma.dailyChallengeSession.findMany({
    where: { playerId, completedAt: { not: null } },
    orderBy: { completedAt: "desc" },
    take: RECENT_SESSION_COUNT,
    select: SESSION_SELECT,
  });
  const newest = recent.find(isOnItsOwnDay);
  if (!newest || newest.cardsPickedAt) return null;
  const rounds = await loadRounds(prisma, playerId, newest);
  return countPicks(rounds) > 0 ? newest.id : null;
}

export async function getDeckStatus(playerId: string | null): Promise<DeckStatus> {
  if (!playerId) return { count: 0, today: "open", newest: [] };
  const [count, newest, waitingSessionId, playedToday] = await Promise.all([
    prisma.playerCard.count({ where: { playerId, vehicle: HAS_CARD } }),
    prisma.playerCard.findMany({
      where: { playerId, vehicle: HAS_CARD },
      orderBy: [{ earnedAt: "desc" }, { id: "asc" }],
      take: NEWEST_CARD_COUNT,
      select: CARD_SELECT,
    }),
    findWaitingSessionId(playerId),
    prisma.dailyChallengeSession.findFirst({
      where: { playerId, completedAt: { not: null }, challenge: { date: startOfTodayUTC() } },
      select: { id: true },
    }),
  ]);
  return {
    count,
    today: waitingSessionId ? "waiting" : playedToday ? "done" : "open",
    newest: newest.map(({ vehicle, image }) => toEarnedCard(vehicle, image)),
  };
}

/** A pocket for each car with stats and a photo, plus any the player has whose photos have since gone. */
export async function getDeckBook(playerId: string | null): Promise<DeckBook> {
  const [vehicles, cards] = await Promise.all([
    prisma.vehicle.findMany({
      where: {
        ...HAS_CARD,
        OR: [{ images: { some: { isActive: true } } }, ...(playerId ? [{ playerCards: { some: { playerId } } }] : [])],
      },
      // The first entry names the car, so its order can't change from one visit to the next.
      orderBy: { id: "asc" },
      select: {
        id: true, make: true, model: true, year: true, countryOfOrigin: true, carStatsId: true,
        carStats: VEHICLE_SELECT.carStats,
        images: { where: { isActive: true }, select: { id: true } },
      },
    }),
    playerId
      ? prisma.playerCard.findMany({
          where: { playerId, vehicle: HAS_CARD },
          orderBy: { id: "asc" },
          select: { ...CARD_SELECT, id: true, imageId: true, earnedAt: true },
        })
      : [],
  ]);
  const cardsByCar = groupBy(cards, (card) => card.vehicle.carStatsId);

  return buildDeckBook(
    [...groupBy(vehicles, (vehicle) => vehicle.carStatsId)].flatMap(([carId, entries]) => {
      if (!carId) return [];
      const [{ make, model, year, countryOfOrigin, carStats }] = entries;
      const owned = cardsByCar.get(carId) ?? [];
      const photoIds = entries.flatMap((entry) => entry.images.map((image) => image.id));
      return {
        id: carId, make, model, year,
        country: toCountryLabel(countryOfOrigin),
        stats: carStats && toCardStats(carStats),
        cards: owned
          .toSorted((a, b) => b.earnedAt.getTime() - a.earnedAt.getTime())
          .map(({ id, vehicle, image, earnedAt }) => ({
            id,
            imageUrl: toEarnedCard(vehicle, image).imageUrl,
            rarity: getCardRarity(vehicle),
            earnedAt: earnedAt.toISOString(),
          })),
        // A card whose photo has been deleted or retired is still one of the versions.
        versionCount: new Set([...photoIds, ...owned.map((card) => card.imageId ?? card.id)]).size,
      };
    }),
  );
}
