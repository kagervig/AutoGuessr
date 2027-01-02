// Tests for GET and POST /api/daily-challenge/cards.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({ prisma: { account: { findUnique: vi.fn() } } }));
vi.mock("@/app/lib/awards", () => ({ awardCards: vi.fn(), tryAward: (award: () => Promise<void>) => award() }));
vi.mock("@/app/lib/player-cards", () => ({
  claimCards: vi.fn(),
  getPickState: vi.fn(),
  InvalidPickError: class extends Error {},
}));

import { awardCards } from "@/app/lib/awards";
import { claimCards, getPickState, InvalidPickError } from "@/app/lib/player-cards";
import { GET, POST } from "./route";

const PLAYER_ID = "11111111-1111-4111-8111-111111111111";
const CARD = {
  vehicle: { make: "Fiat", model: "Panda", year: 1980, countryOfOrigin: "Italy", rarity: "common" as const },
  imageUrl: "https://img.test/panda",
};
const STATE = { sessionId: "s-1", rounds: [], pickCount: 2, picked: null };
const URL = "http://localhost/api/daily-challenge/cards";
const headers = { Cookie: `ag_player=${PLAYER_ID}` };

function post(body: unknown, withPlayer = true) {
  return POST(new NextRequest(URL, { method: "POST", body: JSON.stringify(body), headers: withPlayer ? headers : {} }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getPickState).mockResolvedValue(STATE);
  vi.mocked(claimCards).mockResolvedValue([CARD]);
});

describe("GET /api/daily-challenge/cards", () => {
  it("returns 400 without a sessionId", async () => {
    expect((await GET(new NextRequest(URL, { headers }))).status).toBe(400);
  });

  it("returns 404 to someone without a player cookie", async () => {
    expect((await GET(new NextRequest(`${URL}?sessionId=s-1`))).status).toBe(404);
  });

  it("returns 409 when the daily isn't finished", async () => {
    vi.mocked(getPickState).mockResolvedValue("unfinished");
    expect((await GET(new NextRequest(`${URL}?sessionId=s-1`, { headers }))).status).toBe(409);
  });

  it("returns what the daily offers", async () => {
    const res = await GET(new NextRequest(`${URL}?sessionId=s-1`, { headers }));
    expect(await res.json()).toEqual(STATE);
  });
});

describe("POST /api/daily-challenge/cards", () => {
  it("gives XP for the cards that were saved", async () => {
    await post({ sessionId: "s-1", roundIndexes: [0] });
    expect(awardCards).toHaveBeenCalledWith(PLAYER_ID, "s-1", 1);
  });

  it.each([{}, null, { sessionId: "s-1" }, { sessionId: "s-1", roundIndexes: ["v-1"] }])("returns 400 for %j", async (body) => {
    expect((await post(body)).status).toBe(400);
  });

  it("returns 404 to someone without a player cookie", async () => {
    expect((await post({ sessionId: "s-1", roundIndexes: [0] }, false)).status).toBe(404);
  });

  it("claims for the player in the cookie, whatever the body says", async () => {
    await post({ sessionId: "s-1", roundIndexes: [0, 3], playerId: "someone-else" });
    expect(claimCards).toHaveBeenCalledWith(PLAYER_ID, "s-1", [0, 3]);
  });

  it("returns 400 for a pick the daily doesn't offer", async () => {
    vi.mocked(claimCards).mockRejectedValue(new InvalidPickError("No"));
    expect((await post({ sessionId: "s-1", roundIndexes: [9] })).status).toBe(400);
  });

  it("returns the saved cards when they were already claimed", async () => {
    vi.mocked(claimCards).mockResolvedValue(null);
    vi.mocked(getPickState).mockResolvedValue({ ...STATE, picked: [CARD] });
    expect(await (await post({ sessionId: "s-1", roundIndexes: [0] })).json()).toEqual({ cards: [CARD] });
  });

  it("returns 404 when there is nothing to claim", async () => {
    vi.mocked(claimCards).mockResolvedValue(null);
    vi.mocked(getPickState).mockResolvedValue(null);
    expect((await post({ sessionId: "s-1", roundIndexes: [0] })).status).toBe(404);
  });
});
