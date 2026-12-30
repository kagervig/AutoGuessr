// Tests for the facts about a player's cards that badges are judged on. The database is the only stand-in.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    dailyChallengeSession: { findMany: vi.fn().mockResolvedValue([]) },
    vehicle: { findMany: vi.fn() },
    playerCard: { findMany: vi.fn() },
    gameSession: { count: vi.fn().mockResolvedValue(0), groupBy: vi.fn().mockResolvedValue([]) },
    xpEvent: { count: vi.fn().mockResolvedValue(0) },
    $queryRaw: vi.fn().mockResolvedValue([]),
  },
}));

import { prisma } from "@/app/lib/prisma";
import { loadPlayerFacts } from "./player-facts";

const PANDA = {
  id: "a", make: "Fiat", model: "Panda", year: 1980, countryOfOrigin: "IT", rarity: "common",
  carStatsId: "panda", carStats: { cardRarity: "ultra_rare" }, images: [{ id: "front" }, { id: "side" }],
};

beforeEach(() => {
  const cards = ["front", "side"].map((id) => ({ id, imageId: id, image: null, vehicle: PANDA, earnedAt: new Date(0) }));
  vi.mocked(prisma.playerCard.findMany).mockResolvedValue(cards as never);
  // The second call looks up the answers to dailies, of which there are none.
  vi.mocked(prisma.vehicle.findMany).mockReset().mockResolvedValueOnce([PANDA] as never).mockResolvedValue([]);
});

describe("loadPlayerFacts, with two photos of the only car", () => {
  it("counts both cards", async () => {
    expect((await loadPlayerFacts("player")).cardCount).toBe(2);
  });

  it("has every car", async () => {
    expect((await loadPlayerFacts("player")).hasEveryCar).toBe(true);
  });

  it("finishes the set once", async () => {
    expect((await loadPlayerFacts("player")).completeSets).toBe(1);
  });

  it("judges ultra rare by the card's rarity", async () => {
    expect((await loadPlayerFacts("player")).ultraRareCards).toBe(2);
  });
});
