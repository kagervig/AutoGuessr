// Tests for which cards a daily offers, saving picks, and the deck's status. The database is the only stand-in.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/lib/prisma", () => {
  const prisma = {
    dailyChallengeSession: {
      findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn(),
    },
    vehicle: { findMany: vi.fn() },
    playerCard: { findMany: vi.fn(), createMany: vi.fn(), count: vi.fn() },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((run: (tx: typeof prisma) => unknown) => run(prisma));
  return { prisma };
});

import { prisma } from "@/app/lib/prisma";
import { claimCards, getDeckBook, getDeckStatus, getPickState, InvalidPickError } from "./player-cards";

const PLAYER = "player-1";
const DAY = new Date("2026-12-01T00:00:00Z");

function makePhoto(id: string, vehicleId: string, isActive = true) {
  return { id, vehicleId, filename: id, isActive, transformationSignature: null, cropMethod: "standard" };
}

function makeVehicle(id: string, images = [makePhoto(`photo-${id}`, id)], carStatsId: string | null = `car-${id}`) {
  return {
    id, make: "Fiat", model: id, year: 1980, countryOfOrigin: "IT", rarity: "common", images,
    carStatsId, carStats: carStatsId ? { cardRarity: "rare" } : null,
  };
}

const SESSION = {
  id: "s-1",
  playerId: PLAYER,
  answerVehicleIds: ["a", "b", "c", "d"],
  roundScores: [900, 0, 800, 700],
  startedAt: new Date("2026-12-01T23:59:00Z"),
  completedAt: new Date("2026-12-02T00:03:00Z") as Date | null,
  cardsPickedAt: null as Date | null,
  challenge: { date: DAY, imageIds: ["photo-a", "photo-b", "photo-c", "photo-d"] },
};

function useSession(changes: Partial<typeof SESSION> = {}) {
  const session = { ...SESSION, ...changes } as never;
  vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue(session);
  vi.mocked(prisma.dailyChallengeSession.findUniqueOrThrow).mockResolvedValue(session);
  vi.mocked(prisma.dailyChallengeSession.findMany).mockResolvedValue([session]);
}

function makeCard(vehicleId: string, photoId = `photo-${vehicleId}`, changes = {}) {
  const image = makePhoto(photoId, vehicleId);
  return { id: `card-${photoId}`, imageId: photoId, vehicle: makeVehicle(vehicleId), image, earnedAt: DAY, ...changes };
}

function useCards(...cards: object[]) {
  vi.mocked(prisma.playerCard.findMany).mockResolvedValue(cards as never);
}

const useOwned = (...vehicleIds: string[]) => useCards(...vehicleIds.map((id) => makeCard(id)));

function useVehicles(...vehicles: object[]) {
  vi.mocked(prisma.vehicle.findMany).mockResolvedValue(vehicles as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  useSession();
  useOwned();
  vi.mocked(prisma.dailyChallengeSession.updateMany).mockResolvedValue({ count: 1 });
  vi.mocked(prisma.dailyChallengeSession.findFirst).mockResolvedValue(null);
  vi.mocked(prisma.playerCard.count).mockResolvedValue(0);
  useVehicles(...["a", "b", "c", "d"].map((id) => makeVehicle(id)));
});

async function readState() {
  const state = await getPickState(PLAYER, "s-1");
  if (!state || state === "unfinished") throw new Error("Expected a finished daily");
  return state;
}

describe("getPickState", () => {
  it("offers the cars the player got right", async () => {
    const { rounds } = await readState();
    expect(rounds.map((round) => round.status)).toEqual(["offered", "missed", "offered", "offered"]);
  });

  it("asks for two cards", async () => {
    expect((await readState()).pickCount).toBe(2);
  });

  it("asks for one card when only one can be picked", async () => {
    useOwned("a", "c");
    expect((await readState()).pickCount).toBe(1);
  });

  it("asks for none when every answer was wrong", async () => {
    useSession({ roundScores: [0, 0, 0, 0] });
    expect((await readState()).pickCount).toBe(0);
  });

  it("marks a photo the player already has", async () => {
    useOwned("c");
    expect((await readState()).rounds[2].status).toBe("owned");
  });

  it("offers a photo that came up twice once, as the round the player got right", async () => {
    useSession({ answerVehicleIds: ["b", "a", "b"], roundScores: [0, 500, 600] });
    const { rounds } = await readState();
    expect(rounds.map(({ roundIndex, status }) => [roundIndex, status])).toEqual([[2, "offered"], [1, "offered"]]);
  });

  it("offers another photo of a car the player has", async () => {
    useCards(makeCard("a", "older-photo"));
    expect((await readState()).rounds[0]).toMatchObject({ status: "offered", isNewCar: false });
  });

  it("says when a car would be new to the deck", async () => {
    expect((await readState()).rounds[0].isNewCar).toBe(true);
  });

  it("offers both photos of a car that came up twice", async () => {
    useVehicles(makeVehicle("a", [makePhoto("front", "a"), makePhoto("side", "a")]));
    useSession({
      answerVehicleIds: ["a", "a"], roundScores: [900, 900], challenge: { date: DAY, imageIds: ["front", "side"] },
    });
    expect((await readState()).rounds.map((round) => round.status)).toEqual(["offered", "offered"]);
  });

  it("leaves out a car without stats", async () => {
    useVehicles(makeVehicle("a", undefined, null), ...["b", "c", "d"].map((id) => makeVehicle(id)));
    expect((await readState()).rounds.map((round) => round.roundIndex)).toEqual([1, 2, 3]);
  });

  it("leaves out a car whose photos are all retired", async () => {
    useVehicles(makeVehicle("a", [makePhoto("photo-a", "a", false)]));
    useSession({ answerVehicleIds: ["a"], roundScores: [900] });
    expect((await readState()).rounds).toEqual([]);
  });

  it("shows the card's rarity, not the game's", async () => {
    expect((await readState()).rounds[0].vehicle.rarity).toBe("rare");
  });

  it("uses another photo of the car when the one shown has been retired", async () => {
    const photos = [makePhoto("photo-a", "a", false), makePhoto("spare", "a")];
    vi.mocked(prisma.vehicle.findMany).mockResolvedValue([makeVehicle("a", photos)] as never);
    useSession({ answerVehicleIds: ["a"], roundScores: [900] });
    await claimCards(PLAYER, "s-1", [0]);
    expect(vi.mocked(prisma.playerCard.createMany).mock.calls[0][0]?.data).toMatchObject([{ imageId: "spare" }]);
  });

  it("gives nothing for someone else's daily", async () => {
    expect(await getPickState("player-2", "s-1")).toBeNull();
  });

  it("gives nothing for a daily from the archive", async () => {
    useSession({ startedAt: new Date("2026-12-05T12:00:00Z") });
    expect(await getPickState(PLAYER, "s-1")).toBeNull();
  });

  it("says when the daily isn't finished", async () => {
    useSession({ completedAt: null });
    expect(await getPickState(PLAYER, "s-1")).toBe("unfinished");
  });
});

describe("claimCards", () => {
  it("saves the cards picked, with the photo that was shown", async () => {
    await claimCards(PLAYER, "s-1", [0, 3]);
    expect(vi.mocked(prisma.playerCard.createMany).mock.calls[0][0]?.data).toMatchObject([
      { playerId: PLAYER, vehicleId: "a", imageId: "photo-a", dailySessionId: "s-1" },
      { playerId: PLAYER, vehicleId: "d", imageId: "photo-d", dailySessionId: "s-1" },
    ]);
  });

  it("claims only a finished daily of this player that hasn't been claimed", async () => {
    await claimCards(PLAYER, "s-1", [0, 3]);
    expect(prisma.dailyChallengeSession.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "s-1", playerId: PLAYER, completedAt: { not: null }, cardsPickedAt: null },
    }));
  });

  it("returns null when another tab claimed first", async () => {
    vi.mocked(prisma.dailyChallengeSession.updateMany).mockResolvedValue({ count: 0 });
    expect(await claimCards(PLAYER, "s-1", [0, 3])).toBeNull();
  });

  it.each([
    ["a missed car", [0, 1]],
    ["too many", [0, 2, 3]],
    ["fewer than possible", [0]],
    ["none", []],
    ["a round that doesn't exist", [0, 9]],
  ])("refuses %s", async (_, roundIndexes) => {
    await expect(claimCards(PLAYER, "s-1", roundIndexes)).rejects.toThrow(InvalidPickError);
  });

  it("refuses a photo the player already has", async () => {
    useOwned("a");
    await expect(claimCards(PLAYER, "s-1", [0, 2])).rejects.toThrow(InvalidPickError);
  });

  it("refuses a daily from the archive", async () => {
    useSession({ startedAt: new Date("2026-12-05T12:00:00Z") });
    await expect(claimCards(PLAYER, "s-1", [0, 2])).rejects.toThrow(InvalidPickError);
  });
});

describe("getDeckBook", () => {
  const readPockets = async () => (await getDeckBook(PLAYER)).pages.flatMap((page) => page.pockets.map(({ car }) => car));

  it("puts different entries for one car in the same pocket", async () => {
    useVehicles(makeVehicle("a", undefined, "panda"), makeVehicle("b", undefined, "panda"));
    useCards(makeCard("b", "photo-b", { vehicle: makeVehicle("b", undefined, "panda") }));
    expect(await readPockets()).toMatchObject([{ id: "panda", model: "a", cards: [{ id: "card-photo-b" }], versionCount: 2 }]);
  });

  it("stacks versions with the newest on top", async () => {
    useVehicles(makeVehicle("a", [makePhoto("front", "a"), makePhoto("side", "a"), makePhoto("rear", "a")]));
    useCards(makeCard("a", "front"), makeCard("a", "side", { earnedAt: new Date("2026-12-09T00:00:00Z") }));
    const [car] = await readPockets();
    expect([car.cards.map((card) => card.id), car.versionCount]).toEqual([["card-side", "card-front"], 3]);
  });

  it("counts a card whose photo was deleted as a version", async () => {
    useVehicles(makeVehicle("a"));
    useCards(makeCard("a"), makeCard("a", "gone", { imageId: null, image: null }));
    expect((await readPockets())[0].versionCount).toBe(2);
  });

  it("asks only for cars that have stats", async () => {
    await getDeckBook(PLAYER);
    expect(prisma.vehicle.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ carStatsId: { not: null } }),
    }));
  });
});

describe("getDeckStatus", () => {
  it("is open for someone who has never played", async () => {
    expect(await getDeckStatus(null)).toEqual({ count: 0, today: "open", newest: [] });
  });

  it("is waiting while the newest finished daily has cards to pick", async () => {
    expect((await getDeckStatus(PLAYER)).today).toBe("waiting");
  });

  it("is done once today's daily is finished and picked", async () => {
    useSession({ cardsPickedAt: DAY });
    vi.mocked(prisma.dailyChallengeSession.findFirst).mockResolvedValue({ id: "s-1" } as never);
    expect((await getDeckStatus(PLAYER)).today).toBe("done");
  });

  it("isn't waiting when there was nothing to pick", async () => {
    useSession({ roundScores: [0, 0, 0, 0] });
    expect((await getDeckStatus(PLAYER)).today).toBe("open");
  });

  it("labels the country of the newest cards", async () => {
    useOwned("a");
    expect((await getDeckStatus(PLAYER)).newest[0].vehicle.countryOfOrigin).toBe("Italy");
  });
});
