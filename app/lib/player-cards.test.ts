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
import { claimCards, getDeckStatus, getPickState, InvalidPickError } from "./player-cards";

const PLAYER = "player-1";
const DAY = new Date("2026-12-01T00:00:00Z");

function makePhoto(id: string, vehicleId: string, isActive = true) {
  return { id, vehicleId, filename: id, isActive, transformationSignature: null, cropMethod: "standard" };
}

function makeVehicle(id: string, images = [makePhoto(`photo-${id}`, id)]) {
  return { id, make: "Fiat", model: id, year: 1980, countryOfOrigin: "IT", rarity: "common", images };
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

function useOwned(...vehicleIds: string[]) {
  const cards = vehicleIds.map((vehicleId) => ({
    vehicleId, vehicle: makeVehicle(vehicleId), image: null, earnedAt: DAY,
  }));
  vi.mocked(prisma.playerCard.findMany).mockResolvedValue(cards as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  useSession();
  useOwned();
  vi.mocked(prisma.dailyChallengeSession.updateMany).mockResolvedValue({ count: 1 });
  vi.mocked(prisma.dailyChallengeSession.findFirst).mockResolvedValue(null);
  vi.mocked(prisma.playerCard.count).mockResolvedValue(0);
  vi.mocked(prisma.vehicle.findMany).mockResolvedValue(["a", "b", "c", "d"].map((id) => makeVehicle(id)) as never);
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

  it("marks a car the player already has", async () => {
    useOwned("c");
    expect((await readState()).rounds[2].status).toBe("owned");
  });

  it("offers a car that came up twice once, as the round the player got right", async () => {
    useSession({ answerVehicleIds: ["b", "a", "b"], roundScores: [0, 500, 600] });
    const { rounds } = await readState();
    expect(rounds.map(({ roundIndex, status }) => [roundIndex, status])).toEqual([[2, "offered"], [1, "offered"]]);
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

  it("refuses a car the player already has", async () => {
    useOwned("a");
    await expect(claimCards(PLAYER, "s-1", [0, 2])).rejects.toThrow(InvalidPickError);
  });

  it("refuses a daily from the archive", async () => {
    useSession({ startedAt: new Date("2026-12-05T12:00:00Z") });
    await expect(claimCards(PLAYER, "s-1", [0, 2])).rejects.toThrow(InvalidPickError);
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
