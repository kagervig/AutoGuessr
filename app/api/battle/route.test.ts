// Tests for starting a match. The database is the only stand-in.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => {
  const prisma = {
    account: { findUnique: vi.fn() },
    featureFlag: { findUnique: vi.fn() },
    playerCard: { findMany: vi.fn() },
    vehicle: { findMany: vi.fn() },
    battle: { create: vi.fn(), updateMany: vi.fn() },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((run: (tx: typeof prisma) => unknown) => run(prisma));
  return { prisma };
});

import { prisma } from "@/app/lib/prisma";
import { POST } from "./route";

const PLAYER_ID = "11111111-1111-4111-8111-111111111111";
const HAND = ["a", "b", "c", "d", "e"];

function start(body: unknown, headers: HeadersInit = { Cookie: `ag_player=${PLAYER_ID}` }) {
  return POST(new NextRequest("http://localhost/api/battle", { method: "POST", headers, body: JSON.stringify(body) }));
}

function own(carIds: string[]) {
  vi.mocked(prisma.playerCard.findMany).mockResolvedValue(
    carIds.map((id) => ({ imageId: `photo-${id}`, vehicle: { carStatsId: id } })) as never,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.featureFlag.findUnique).mockResolvedValue({ enabled: true } as never);
  vi.mocked(prisma.vehicle.findMany).mockResolvedValue(HAND.map((id) => ({ carStatsId: id })) as never);
  vi.mocked(prisma.battle.create).mockResolvedValue({ id: "battle-1" } as never);
  own(HAND);
});

describe("POST /api/battle", () => {
  it("returns the match", async () => {
    expect(await (await start({ mode: "blind", carIds: HAND })).json()).toEqual({ id: "battle-1" });
  });

  it("saves the photos in the order the cars were chosen", async () => {
    own(["c", "a", "e", "d", "b"]);
    await start({ mode: "blind", carIds: HAND });
    expect(vi.mocked(prisma.battle.create).mock.calls[0][0].data.handImageIds).toEqual(HAND.map((id) => `photo-${id}`));
  });

  it("ends the player's unfinished match as a loss", async () => {
    await start({ mode: "blind", carIds: HAND });
    expect(prisma.battle.updateMany).toHaveBeenCalledWith({
      where: { playerId: PLAYER_ID, endedAt: null }, data: { isWon: false, endedAt: expect.any(Date) },
    });
  });

  it.each([
    ["an unknown mode", { mode: "hard", carIds: HAND }],
    ["no cars", { mode: "easy" }],
    ["too few cars", { mode: "easy", carIds: HAND.slice(1) }],
    ["the same car twice", { mode: "easy", carIds: ["a", "a", "b", "c", "d"] }],
    ["something else entirely", null],
  ])("refuses %s", async (_, body) => {
    expect((await start(body)).status).toBe(400);
  });

  it("refuses a car the player doesn't have", async () => {
    own(HAND.slice(1));
    expect((await start({ mode: "easy", carIds: HAND })).status).toBe(400);
  });

  it("returns 404 to someone without a player cookie", async () => {
    expect((await start({ mode: "easy", carIds: HAND }, {})).status).toBe(404);
  });

  it("returns 404 while card battle is off", async () => {
    vi.mocked(prisma.featureFlag.findUnique).mockResolvedValue(null);
    expect((await start({ mode: "easy", carIds: HAND })).status).toBe(404);
  });
});
