// Tests for playing a round over the API. The rules themselves are tested in app/lib/battle-match.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { BattleState } from "@/app/lib/battle-match";

vi.mock("@/app/lib/prisma", () => ({
  prisma: { account: { findUnique: vi.fn() }, featureFlag: { findUnique: vi.fn() } },
}));
vi.mock("@/app/lib/awards", () => ({ awardBattle: vi.fn(), tryAward: (award: () => Promise<void>) => award() }));
vi.mock("@/app/lib/battle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/battle")>()), playRound: vi.fn(),
}));

import { awardBattle } from "@/app/lib/awards";
import { InvalidPlayError, OutOfStepError, playRound } from "@/app/lib/battle";
import { prisma } from "@/app/lib/prisma";
import { POST } from "./route";

const PLAYER_ID = "11111111-1111-4111-8111-111111111111";
const PLAY = { sequence: 0, carId: "a", stat: "powerHp", call: "higher" };
const BATTLE: BattleState = { id: "battle-1", mode: "easy", hand: [], rounds: [], rivalPhotoUrl: null, isWon: null, isOver: false };

function play(body: unknown = PLAY, headers: HeadersInit = { Cookie: `ag_player=${PLAYER_ID}` }) {
  const request = new NextRequest("http://localhost/api/battle/battle-1/play", {
    method: "POST", headers, body: JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ id: "battle-1" }) });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.featureFlag.findUnique).mockResolvedValue({ enabled: true } as never);
  vi.mocked(playRound).mockResolvedValue(BATTLE);
});

describe("POST /api/battle/[id]/play", () => {
  it("returns the match", async () => {
    expect(await (await play()).json()).toEqual(BATTLE);
  });

  it("gives no XP before the match is over", async () => {
    await play();
    expect(awardBattle).not.toHaveBeenCalled();
  });

  it("gives XP once the match is over", async () => {
    vi.mocked(playRound).mockResolvedValue({ ...BATTLE, isOver: true });
    await play();
    expect(awardBattle).toHaveBeenCalledWith("battle-1");
  });

  it.each([
    ["stat", { ...PLAY, stat: "colour" }],
    ["call", { ...PLAY, call: "sideways" }],
    ["round", { ...PLAY, sequence: "0" }],
    ["car", { ...PLAY, carId: 7 }],
  ])("refuses a %s it doesn't know", async (_, body) => {
    expect((await play(body)).status).toBe(400);
  });

  it("refuses a play the rules don't allow", async () => {
    vi.mocked(playRound).mockRejectedValue(new InvalidPlayError());
    expect((await play()).status).toBe(400);
  });

  it("sends the match as it stands to a browser that is behind", async () => {
    vi.mocked(playRound).mockRejectedValue(new OutOfStepError(BATTLE));
    const response = await play();
    expect({ status: response.status, body: await response.json() }).toMatchObject({ status: 409, body: { battle: BATTLE } });
  });

  it("returns 404 for someone else's match", async () => {
    vi.mocked(playRound).mockResolvedValue(null);
    expect((await play()).status).toBe(404);
  });

  it("returns 404 while card battle is off", async () => {
    vi.mocked(prisma.featureFlag.findUnique).mockResolvedValue(null);
    expect((await play()).status).toBe(404);
  });
});
