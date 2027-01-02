// Tests for opening a reward.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({
  prisma: { account: { findUnique: vi.fn() }, featureFlag: { findUnique: vi.fn() } },
}));
vi.mock("@/app/lib/awards", () => ({ awardBadges: vi.fn(), tryAward: (award: () => Promise<void>) => award() }));
vi.mock("@/app/lib/starter-pack", () => ({ openStarterPack: vi.fn() }));

import { prisma } from "@/app/lib/prisma";
import { openStarterPack } from "@/app/lib/starter-pack";
import { POST } from "./route";

const PLAYER_ID = "11111111-1111-4111-8111-111111111111";

function open(headers: HeadersInit = { Cookie: `ag_player=${PLAYER_ID}` }) {
  const request = new NextRequest("http://localhost/api/cards/grants/pack-1", { method: "POST", headers });
  return POST(request, { params: Promise.resolve({ id: "pack-1" }) });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.featureFlag.findUnique).mockResolvedValue({ enabled: true } as never);
  vi.mocked(openStarterPack).mockResolvedValue(10);
});

describe("POST /api/cards/grants/[id]", () => {
  it("says how many cards the deck has", async () => {
    expect(await (await open()).json()).toEqual({ deckCount: 10 });
  });

  it("opens it for the player in the cookie", async () => {
    await open();
    expect(openStarterPack).toHaveBeenCalledWith(PLAYER_ID, "pack-1");
  });

  it("returns 404 to someone without a player cookie", async () => {
    expect((await open({})).status).toBe(404);
  });

  it("returns 404 for a pack that isn't theirs", async () => {
    vi.mocked(openStarterPack).mockResolvedValue(null);
    expect((await open()).status).toBe(404);
  });

  it("returns 404 while card battle is off", async () => {
    vi.mocked(prisma.featureFlag.findUnique).mockResolvedValue(null);
    expect((await open()).status).toBe(404);
  });
});
