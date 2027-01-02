// Tests for who gets a starter pack, and for keeping the one that was dealt. The database is the only stand-in.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/lib/prisma", () => {
  const prisma = {
    featureFlag: { findUnique: vi.fn() },
    cardGrant: { findUnique: vi.fn(), findFirst: vi.fn(), upsert: vi.fn(), update: vi.fn() },
    dailyChallengeSession: { findMany: vi.fn() },
    playerCard: { findMany: vi.fn(), createMany: vi.fn(), count: vi.fn() },
    vehicle: { findMany: vi.fn() },
    carStats: { findMany: vi.fn() },
    image: { findMany: vi.fn() },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((run: (tx: typeof prisma) => unknown) => run(prisma));
  return { prisma };
});

import { prisma } from "@/app/lib/prisma";
import { getStarterPack, hasStarterPack, openStarterPack } from "./starter-pack";

const PLAYER = "player-1";
const GRANT = { id: "pack-1", imageIds: ["photo-a"], claimedAt: null as Date | null };

const useFlag = (enabled: boolean) => vi.mocked(prisma.featureFlag.findUnique).mockResolvedValue({ enabled } as never);
function useGrant(grant: typeof GRANT | null) {
  vi.mocked(prisma.cardGrant.findUnique).mockResolvedValue(grant as never);
  vi.mocked(prisma.cardGrant.findFirst).mockResolvedValue(grant as never);
}

const ON_THE_DAY = { id: "s-1", cardsPickedAt: new Date("2026-12-30T16:00:00Z"), startedAt: new Date("2026-12-30T15:00:00Z"), challenge: { date: new Date("2026-12-30T00:00:00Z") } };
const FROM_THE_ARCHIVE = { ...ON_THE_DAY, challenge: { date: new Date("2026-08-01T00:00:00Z") } };

/** Answers both the eligibility query (completed dailies) and the waiting-cards one. */
function useFinishedDailies(sessions: (typeof ON_THE_DAY)[]) {
  vi.mocked(prisma.dailyChallengeSession.findMany).mockResolvedValue(sessions as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  useFlag(true);
  useGrant(null);
  useFinishedDailies([ON_THE_DAY]);
  vi.mocked(prisma.playerCard.findMany).mockResolvedValue([]);
  vi.mocked(prisma.playerCard.count).mockResolvedValue(10);
  vi.mocked(prisma.image.findMany).mockResolvedValue([{
    id: "photo-a", vehicleId: "a", filename: "a", isActive: true, transformationSignature: null, cropMethod: "standard",
    vehicle: {
      id: "a", make: "Fiat", model: "Panda", year: 1980, countryOfOrigin: "IT", rarity: "common",
      carStatsId: "car-a", carStats: { cardRarity: "common" }, images: [],
    },
  }] as never);
});

describe("hasStarterPack", () => {
  it("is for a player who has finished a daily", async () => {
    expect(await hasStarterPack(PLAYER)).toBe(true);
  });

  it("isn't for a player who hasn't", async () => {
    useFinishedDailies([]);
    expect(await hasStarterPack(PLAYER)).toBe(false);
  });

  it("isn't for a player who has only finished past dailies", async () => {
    useFinishedDailies([FROM_THE_ARCHIVE]);
    expect(await hasStarterPack(PLAYER)).toBe(false);
  });

  it("is over once the pack is open", async () => {
    useGrant({ ...GRANT, claimedAt: new Date() });
    expect(await hasStarterPack(PLAYER)).toBe(false);
  });

  it("waits for card battle to be turned on", async () => {
    useFlag(false);
    expect(await hasStarterPack(PLAYER)).toBe(false);
  });
});

describe("getStarterPack", () => {
  it("shows the pack that was already dealt", async () => {
    useGrant(GRANT);
    expect((await getStarterPack(PLAYER))?.cards.map(({ vehicle }) => vehicle.model)).toEqual(["Panda"]);
  });
});

describe("openStarterPack", () => {
  it("adds the dealt photos to the deck", async () => {
    useGrant(GRANT);
    await openStarterPack(PLAYER, "pack-1");
    expect(vi.mocked(prisma.playerCard.createMany).mock.calls[0][0]?.data).toMatchObject([
      { playerId: PLAYER, vehicleId: "a", imageId: "photo-a", grantId: "pack-1" },
    ]);
  });

  it("adds nothing the second time", async () => {
    useGrant({ ...GRANT, claimedAt: new Date() });
    await openStarterPack(PLAYER, "pack-1");
    expect(prisma.playerCard.createMany).not.toHaveBeenCalled();
  });

  it("returns null for a pack that isn't the player's", async () => {
    expect(await openStarterPack(PLAYER, "pack-2")).toBeNull();
  });
});
