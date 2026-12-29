// Tests for GET /api/daily-challenge/session
import { vi, describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/daily-challenge", () => ({
  getOrCreateTodaysChallenge: vi.fn(),
  getChallengeByDate: vi.fn(),
}));

vi.mock("@/app/lib/car-of-the-day", () => ({
  getOrCreateTodaysFeatured: vi.fn(),
}));

vi.mock("@/app/lib/game", () => ({
  imageUrl: (filename: string) => `https://img.test/${filename}`,
  vehicleLabel: (v: { make: string; model: string }) => `${v.make} ${v.model}`,
  selectDistractors: vi.fn(),
  shuffle: <T>(arr: T[]) => arr,
}));

vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    player: { createMany: vi.fn() },
    account: { findUnique: vi.fn() },
    dailyChallengeSession: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    image: { findMany: vi.fn() },
    vehicle: { findMany: vi.fn() },
  },
}));

import { GET } from "./route";
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";

import { getChallengeByDate, getOrCreateTodaysChallenge } from "@/app/lib/daily-challenge";
import { getOrCreateTodaysFeatured } from "@/app/lib/car-of-the-day";
import { selectDistractors } from "@/app/lib/game";

const PLAYER_ID = "11111111-1111-4111-8111-111111111111";

const CHALLENGE = {
  id: 1,
  date: new Date("2025-01-01"),
  imageIds: ["img-1"],
  isPublished: true,
  curatedBy: null,
  generatedAt: new Date("2024-12-31"),
};

const IMAGE_1 = {
  id: "img-1",
  filename: "cars/supra",
  vehicleId: "v-1",
  isHardcoreEligible: false,
  transformationSignature: null,
  cropMethod: "standard",
  vehicle: {
    id: "v-1",
    make: "Toyota",
    model: "Supra",
    year: 1994,
    era: "retro",
    rarity: "common",
    categories: [],
  },
};

const VEHICLE_POOL = [
  { id: "v-1", make: "Toyota", model: "Supra", era: "retro", categories: [] },
  { id: "v-2", make: "Nissan", model: "GT-R", era: "modern", categories: [] },
  { id: "v-3", make: "Honda", model: "NSX", era: "retro", categories: [] },
  { id: "v-4", make: "Mazda", model: "RX-7", era: "modern", categories: [] },
];

const DISTRACTORS = [
  { id: "v-2", make: "Nissan", model: "GT-R", era: "modern", categorySlugs: [] },
  { id: "v-3", make: "Honda", model: "NSX", era: "retro", categorySlugs: [] },
  { id: "v-4", make: "Mazda", model: "RX-7", era: "modern", categorySlugs: [] },
];

const SAVED_SESSION = {
  id: "saved-session",
  challengeId: CHALLENGE.id,
  answerVehicleIds: ["v-1"],
  roundBonuses: [{ isHardcore: true, isCotd: true, isRareFind: false }],
  roundScores: [] as number[],
  completedAt: null,
  playerId: PLAYER_ID,
};

function makeRequest(params?: Record<string, string>, cookies?: Record<string, string>) {
  const url = new URL("http://localhost/api/daily-challenge/session");
  if (params) {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  }
  const headers: Record<string, string> = {};
  if (cookies) {
    headers["Cookie"] = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");
  }
  return new NextRequest(url, { headers });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getChallengeByDate).mockResolvedValue(CHALLENGE as never);
  vi.mocked(getOrCreateTodaysChallenge).mockResolvedValue(CHALLENGE as never);
  vi.mocked(getOrCreateTodaysFeatured).mockResolvedValue({ vehicleId: "v-cotd" } as never);
  vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue(null);
  vi.mocked(prisma.dailyChallengeSession.create).mockResolvedValue({ id: "session-uuid" } as never);
  vi.mocked(prisma.image.findMany).mockResolvedValue([IMAGE_1] as never);
  vi.mocked(prisma.vehicle.findMany).mockResolvedValue(VEHICLE_POOL as never);
  vi.mocked(selectDistractors).mockReturnValue(DISTRACTORS as never);
});

describe("GET /api/daily-challenge/session", () => {
  it("returns 403 for a future date", async () => {
    const res = await GET(makeRequest({ date: "2099-01-01" }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toMatch(/not yet available/i);
  });

  it("returns 404 when challenge not found for date", async () => {
    vi.mocked(getChallengeByDate).mockResolvedValue(null);
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    expect(res.status).toBe(404);
  });

  it("returns 403 when player already finished a session for this challenge", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({ ...SAVED_SESSION, id: "existing-session", completedAt: new Date() } as never);
    const res = await GET(makeRequest({ date: "2025-01-01", playerId: PLAYER_ID }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.existingSessionId).toBe("existing-session");
  });

  it("returns sessionId and rounds for a valid request", async () => {
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sessionId).toBeDefined();
    expect(body.rounds).toHaveLength(1);
  });

  it("each round includes roundIndex, imageUrl, distractors, and bonusFlags", async () => {
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    const { rounds } = await res.json();
    const round = rounds[0];
    expect(round.roundIndex).toBe(0);
    expect(round.imageUrl).toContain("cars/supra");
    expect(round.distractors).toHaveLength(4);
    expect(round.bonusFlags).toBeDefined();
  });

  it("bonusFlags default to false when no special conditions apply", async () => {
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    const { rounds } = await res.json();
    expect(rounds[0].bonusFlags).toEqual({ isHardcore: false, isCotd: false, isRareFind: false });
  });

  it("sets isHardcore when image is hardcore eligible", async () => {
    vi.mocked(prisma.image.findMany).mockResolvedValue([{ ...IMAGE_1, isHardcoreEligible: true }] as never);
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    const { rounds } = await res.json();
    expect(rounds[0].bonusFlags.isHardcore).toBe(true);
  });

  it("sets isCotd when vehicle matches car of the day", async () => {
    vi.mocked(getOrCreateTodaysFeatured).mockResolvedValue({ vehicleId: "v-1" } as never);
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    const { rounds } = await res.json();
    expect(rounds[0].bonusFlags.isCotd).toBe(true);
  });

  it("sets isRareFind for rare rarity", async () => {
    vi.mocked(prisma.image.findMany).mockResolvedValue([
      { ...IMAGE_1, vehicle: { ...IMAGE_1.vehicle, rarity: "rare" } },
    ] as never);
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    const { rounds } = await res.json();
    expect(rounds[0].bonusFlags.isRareFind).toBe(true);
  });

  it("sets isRareFind for ultra_rare rarity", async () => {
    vi.mocked(prisma.image.findMany).mockResolvedValue([
      { ...IMAGE_1, vehicle: { ...IMAGE_1.vehicle, rarity: "ultra_rare" } },
    ] as never);
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    const { rounds } = await res.json();
    expect(rounds[0].bonusFlags.isRareFind).toBe(true);
  });

  it("includes the correct vehicle among the distractor choices", async () => {
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    const { rounds } = await res.json();
    const vehicleIds = rounds[0].distractors.map((d: { vehicleId: string }) => d.vehicleId);
    expect(vehicleIds).toContain("v-1");
  });

  it("creates a session row with correct answer vehicle IDs", async () => {
    await GET(makeRequest({ date: "2025-01-01", playerId: PLAYER_ID }));
    expect(vi.mocked(prisma.dailyChallengeSession.create)).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          playerId: PLAYER_ID,
          challengeId: CHALLENGE.id,
          answerVehicleIds: ["v-1"],
        }),
      })
    );
  });

  it("gives a session to a new player when the browser sends no id", async () => {
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    const [cookie] = res.headers.getSetCookie().filter((value) => value.startsWith("ag_player="));
    const { data } = vi.mocked(prisma.dailyChallengeSession.create).mock.calls[0][0];
    expect(cookie).toContain(`ag_player=${data.playerId};`);
  });

  it("saves the player before their session", async () => {
    await GET(makeRequest({ date: "2025-01-01", playerId: PLAYER_ID }));
    const [saved] = vi.mocked(prisma.player.createMany).mock.invocationCallOrder;
    expect(saved).toBeLessThan(vi.mocked(prisma.dailyChallengeSession.create).mock.invocationCallOrder[0]);
  });

  it("uses the player in the cookie instead of the one the browser sends", async () => {
    await GET(makeRequest({ date: "2025-01-01", playerId: "22222222-2222-4222-8222-222222222222" }, { ag_player: PLAYER_ID }));
    expect(prisma.dailyChallengeSession.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ playerId: PLAYER_ID }) }),
    );
  });

  it("sets both the player and the played cookie", async () => {
    const res = await GET(makeRequest({ date: "2025-01-01", playerId: PLAYER_ID }));
    expect(res.headers.getSetCookie().map((cookie) => cookie.split("=")[0])).toEqual([`dc_played_${CHALLENGE.id}`, "ag_player"]);
  });

  it("returns the other session when the player starts twice at once", async () => {
    vi.mocked(prisma.dailyChallengeSession.create).mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("Taken", { code: "P2002", clientVersion: "7" }));
    vi.mocked(prisma.dailyChallengeSession.findUnique)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...SAVED_SESSION, id: "first-start" } as never);
    const res = await GET(makeRequest({ date: "2025-01-01", playerId: PLAYER_ID }));
    expect((await res.json()).sessionId).toBe("first-start");
  });

  it("does not hide other errors from saving the session", async () => {
    vi.mocked(prisma.dailyChallengeSession.create).mockRejectedValueOnce(new Error("Database down"));
    await expect(GET(makeRequest({ date: "2025-01-01" }))).rejects.toThrow("Database down");
  });

  it("returns 403 when the played cookie names a finished session", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({ ...SAVED_SESSION, id: "existing-session-id", completedAt: new Date() } as never);
    const res = await GET(makeRequest(
      { date: "2025-01-01" },
      { [`dc_played_${CHALLENGE.id}`]: "existing-session-id" },
    ));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.existingSessionId).toBe("existing-session-id");
  });

  it("sets the played cookie on successful session creation", async () => {
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("Set-Cookie");
    expect(setCookie).toContain(`dc_played_${CHALLENGE.id}=`);
    expect(setCookie).toContain("HttpOnly");
  });

  it("isCotd is false when COTD lookup fails", async () => {
    vi.mocked(getOrCreateTodaysFeatured).mockRejectedValue(new Error("no cotd"));
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    expect(res.status).toBe(200);
    const { rounds } = await res.json();
    expect(rounds[0].bonusFlags.isCotd).toBe(false);
  });

  it("includes the image ID so players can rate the image", async () => {
    const res = await GET(makeRequest({ date: "2025-01-01" }));
    const { rounds } = await res.json();
    expect(rounds[0].imageId).toBe("img-1");
  });

  describe("when someone else played in this browser", () => {
    const cookies = { [`dc_played_${CHALLENGE.id}`]: "their-session", ag_player: PLAYER_ID };

    it.each([
      ["finished", new Date()],
      ["left unfinished", null],
    ])("starts a new session after they %s theirs", async (_, completedAt) => {
      vi.mocked(prisma.dailyChallengeSession.findUnique).mockImplementation((({ where }: { where: { id?: string } }) =>
        Promise.resolve(where.id ? { ...SAVED_SESSION, id: "their-session", playerId: "someone-else", completedAt } : null)) as never);
      const res = await GET(makeRequest({ date: "2025-01-01" }, cookies));
      expect(res.status).toBe(200);
      expect((await res.json()).sessionId).not.toBe("their-session");
      expect(prisma.dailyChallengeSession.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ playerId: PLAYER_ID }) }),
      );
    });
  });

  it("starts a session when the played cookie names one that no longer exists", async () => {
    const res = await GET(makeRequest({ date: "2025-01-01" }, { [`dc_played_${CHALLENGE.id}`]: "gone" }));
    expect(res.status).toBe(200);
  });

  describe("resuming an unfinished session", () => {
    const cookies = { [`dc_played_${CHALLENGE.id}`]: "saved-session" };

    beforeEach(() => {
      vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({ ...SAVED_SESSION, roundScores: [700] } as never);
    });

    it("returns the same session with the rounds already answered", async () => {
      const res = await GET(makeRequest({ date: "2025-01-01" }, cookies));
      expect(await res.json()).toMatchObject({ sessionId: "saved-session", roundScores: [700] });
    });

    it("gives a session without a player to this one", async () => {
      vi.mocked(prisma.dailyChallengeSession.findUnique)
        .mockResolvedValueOnce({ ...SAVED_SESSION, playerId: null } as never)
        .mockResolvedValueOnce(null);
      await GET(makeRequest({ date: "2025-01-01", playerId: PLAYER_ID }, cookies));
      expect(prisma.dailyChallengeSession.update).toHaveBeenCalledWith({
        where: { id: "saved-session" },
        data: { playerId: PLAYER_ID },
      });
    });

    it("does not create a second session", async () => {
      await GET(makeRequest({ date: "2025-01-01" }, cookies));
      expect(prisma.dailyChallengeSession.create).not.toHaveBeenCalled();
    });

    it("keeps the bonus flags saved when the session started", async () => {
      const res = await GET(makeRequest({ date: "2025-01-01" }, cookies));
      const { rounds } = await res.json();
      expect(rounds[0].bonusFlags).toEqual(SAVED_SESSION.roundBonuses[0]);
    });
  });
});

describe("GET /api/daily-challenge/session choices", () => {
  // Fresh wrong answers on each reload would give away the one choice that never changes.
  it("offers the same choices each time a session is resumed", async () => {
    const game = await vi.importActual<typeof import("@/app/lib/game")>("@/app/lib/game");
    vi.mocked(selectDistractors).mockImplementation(game.selectDistractors);
    const pool = Array.from({ length: 40 }, (_, i) => ({ id: `v-${i + 1}`, make: `Make ${i}`, model: `Model ${i}`, era: "retro", categories: [] }));
    vi.mocked(prisma.vehicle.findMany).mockResolvedValue(pool as never);
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue(SAVED_SESSION as never);
    const cookies = { [`dc_played_${CHALLENGE.id}`]: "saved-session" };

    const first = await (await GET(makeRequest({ date: "2025-01-01" }, cookies))).json();
    const second = await (await GET(makeRequest({ date: "2025-01-01" }, cookies))).json();

    expect(second.rounds[0].distractors).toEqual(first.rounds[0].distractors);
  });
});
