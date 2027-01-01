import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/guess/route";

vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    round: { findUnique: vi.fn() },
    guess: { create: vi.fn(), count: vi.fn() },
  },
}));

vi.mock("@/app/lib/image-stats", () => ({ recordImageResult: vi.fn() }));

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, after: (fn: () => void) => void fn() };
});

const { prisma } = await import("@/app/lib/prisma");
const { recordImageResult } = await import("@/app/lib/image-stats");

const GAME_ID = "game-abc123";
const ROUND_ID = "round-xyz";
const TOKEN = "secret-token";

function makeRequest(body: object, cookie?: string) {
  return new NextRequest("http://localhost/api/guess", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

function mockRound(overrides: object = {}) {
  vi.mocked(prisma.round.findUnique).mockResolvedValue({
    id: ROUND_ID,
    gameId: GAME_ID,
    guess: null,
    timeLimitMs: null,
    proBonus: 0,
    session: {
      mode: "standard",
      sessionToken: TOKEN,
    },
    image: {
      id: "img-1",
      vehicleId: "vehicle-1",
      vehicle: {
        make: "Toyota",
        model: "Supra",
        year: 1993,
        aliases: [],
      },
    },
    ...overrides,
  } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/guess", () => {
  it("should return 400 when roundId is missing", async () => {
    const res = await POST(makeRequest({ rawInput: "Toyota Supra" }));
    expect(res.status).toBe(400);
  });

  it("should return 404 when round not found", async () => {
    vi.mocked(prisma.round.findUnique).mockResolvedValue(null);
    const res = await POST(makeRequest({ roundId: ROUND_ID, rawInput: "Toyota Supra" }));
    expect(res.status).toBe(404);
  });

  it("should return 401 when cookie is missing", async () => {
    mockRound();
    const res = await POST(makeRequest({ roundId: ROUND_ID, rawInput: "Toyota Supra" }));
    expect(res.status).toBe(401);
    const data = await res.json();
    expect(data.error).toBe("Unauthorised");
  });

  it("should return 401 when cookie value does not match", async () => {
    mockRound();
    const res = await POST(
      makeRequest(
        { roundId: ROUND_ID, rawInput: "Toyota Supra" },
        `st_${GAME_ID}=wrong-token`
      )
    );
    expect(res.status).toBe(401);
  });

  it("should return 409 once the game has ended, when its answers can be seen", async () => {
    mockRound({ session: { mode: "standard", sessionToken: TOKEN, endedAt: new Date() } });
    const res = await POST(makeRequest({ roundId: ROUND_ID, guessedMake: "Toyota", guessedModel: "Supra" }, `st_${GAME_ID}=${TOKEN}`));
    expect(res.status).toBe(409);
    expect(prisma.guess.create).not.toHaveBeenCalled();
  });

  it("should proceed past auth with a valid cookie", async () => {
    mockRound();
    vi.mocked(prisma.guess.create).mockResolvedValue({ id: "guess-1" } as never);

    const res = await POST(
      makeRequest(
        { roundId: ROUND_ID, rawInput: "Toyota Supra", guessedMake: "Toyota", guessedModel: "Supra" },
        `st_${GAME_ID}=${TOKEN}`
      )
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.guessId).toBe("guess-1");
  });

  describe("when the round already has a guess", () => {
    const SAVED_GUESS = {
      id: "guess-1",
      isCorrect: false,
      partialCredit: 1,
      yearDelta: 2,
      makePoints: 300,
      modelPoints: 0,
      yearBonus: 120,
      timeBonus: 40,
      proBonus: 0,
      dailyDiscoveryBonus: 0,
      modeMultiplier: 1.7,
      pointsEarned: 782,
    };
    const body = { roundId: ROUND_ID, rawInput: "Toyota Supra", guessedMake: "Toyota", guessedModel: "Supra" };

    beforeEach(() => mockRound({ guess: SAVED_GUESS }));

    it("should return the saved result to the player who owns the game", async () => {
      const res = await POST(makeRequest(body, `st_${GAME_ID}=${TOKEN}`));
      expect(await res.json()).toMatchObject({
        guessId: "guess-1",
        makeMatch: true,
        modelMatch: false,
        yearDelta: 2,
        pointsEarned: 782,
        vehicle: { make: "Toyota", model: "Supra", year: 1993 },
      });
    });

    it("should not save another guess", async () => {
      await POST(makeRequest(body, `st_${GAME_ID}=${TOKEN}`));
      expect(prisma.guess.create).not.toHaveBeenCalled();
    });

    it("should return 401 to anyone else", async () => {
      const res = await POST(makeRequest(body, `st_${GAME_ID}=wrong-token`));
      expect(res.status).toBe(401);
    });
  });

  it("should remember a found Car of the Day for 180 days", async () => {
    mockRound({ session: { mode: "standard", sessionToken: TOKEN, featuredVehicleIdAtStart: "vehicle-1" } });
    vi.mocked(prisma.guess.create).mockResolvedValue({ id: "guess-1" } as never);
    const res = await POST(makeRequest({ roundId: ROUND_ID, guessedVehicleId: "vehicle-1" }, `st_${GAME_ID}=${TOKEN}`));
    expect(res.headers.get("Set-Cookie")).toContain(`Max-Age=${180 * 24 * 60 * 60}`);
  });

  it("should count the result towards the image's difficulty", async () => {
    mockRound();
    vi.mocked(prisma.guess.create).mockResolvedValue({ id: "guess-1" } as never);
    await POST(makeRequest({ roundId: ROUND_ID, guessedVehicleId: "vehicle-1" }, `st_${GAME_ID}=${TOKEN}`));
    expect(recordImageResult).toHaveBeenCalledWith("img-1", true);
  });

  describe("Higher or Lower", () => {
    async function pick(guessedVehicleId: string, correctSoFar = 2) {
      mockRound({
        sequenceNumber: 3,
        session: { mode: "higher_lower", sessionToken: TOKEN },
        comparisonImage: { vehicle: { make: "Mazda", model: "RX-8", year: 2004 } },
      });
      vi.mocked(prisma.guess.count).mockResolvedValue(correctSoFar);
      vi.mocked(prisma.guess.create).mockResolvedValue({ id: "guess-1" } as never);
      return POST(makeRequest({ roundId: ROUND_ID, guessedVehicleId }, `st_${GAME_ID}=${TOKEN}`));
    }

    it("should pay by streak for the older car", async () => {
      expect((await (await pick("vehicle-1")).json()).pointsEarned).toBe(300);
    });

    it("should pay nothing for the newer car", async () => {
      expect((await (await pick("vehicle-2")).json()).pointsEarned).toBe(0);
    });

    it("should reveal the other car's year", async () => {
      expect((await (await pick("vehicle-1")).json()).comparisonVehicle.year).toBe(2004);
    });

    it("should refuse picks after a miss", async () => {
      expect((await pick("vehicle-1", 1)).status).toBe(400);
    });

    it("should not affect the image's difficulty", async () => {
      await pick("vehicle-1");
      expect(recordImageResult).not.toHaveBeenCalled();
    });
  });

  describe("Time Attack", () => {
    async function answer(guessedVehicleId: string, overrides: object = {}) {
      mockRound({ session: { mode: "time_attack", sessionToken: TOKEN, featuredVehicleIdAtStart: "vehicle-1" }, ...overrides });
      vi.mocked(prisma.guess.create).mockResolvedValue({ id: "guess-1" } as never);
      const res = await POST(makeRequest({ roundId: ROUND_ID, guessedVehicleId, timeTakenMs: 500 }, `st_${GAME_ID}=${TOKEN}`));
      return res.json();
    }

    it("should pay one point, without bonuses, for a correct answer", async () => {
      expect((await answer("vehicle-1")).pointsEarned).toBe(1);
    });

    it("should take nothing away for a wrong answer", async () => {
      expect((await answer("vehicle-2")).pointsEarned).toBe(0);
    });

    it("should report a resent answer as correct when it was", async () => {
      const saved = { id: "guess-1", isCorrect: true, makePoints: 0, modelPoints: 0, pointsEarned: 1 };
      expect((await answer("vehicle-1", { guess: saved })).makeMatch).toBe(true);
    });

    it("should not affect the image's difficulty", async () => {
      await answer("vehicle-2");
      expect(recordImageResult).not.toHaveBeenCalled();
    });
  });

  it("should send the car's stats for its finished card", async () => {
    const stats = { powerHp: 276, topSpeedKmh: 250, zeroTo100: 4.9, weightKg: 1510, marketValueUsd: 60000, numberBuilt: 45000 };
    const vehicle = { make: "Toyota", model: "Supra", year: 1993, countryOfOrigin: "JP", rarity: "common", aliases: [] };
    mockRound({ image: { id: "img-1", vehicleId: "vehicle-1", vehicle: { ...vehicle, carStats: { cardRarity: "rare", ...stats } } } });
    vi.mocked(prisma.guess.create).mockResolvedValue({ id: "guess-1" } as never);
    const res = await POST(makeRequest({ roundId: ROUND_ID, guessedVehicleId: "vehicle-1" }, `st_${GAME_ID}=${TOKEN}`));
    expect((await res.json()).vehicle.stats).toEqual(stats);
  });

  it("should score Hardcore by how far the image had cleared", async () => {
    const reveal = { type: "pixels", settings: { stepSeconds: 2, stepCount: 10 } };
    mockRound({ reveal, session: { mode: "hardcore", sessionToken: TOKEN } });
    vi.mocked(prisma.guess.create).mockResolvedValue({ id: "guess-1" } as never);
    const body = { roundId: ROUND_ID, guessedMake: "Toyota", guessedModel: "Supra", revealStep: 6 };
    const res = await POST(makeRequest(body, `st_${GAME_ID}=${TOKEN}`));
    expect((await res.json()).modeMultiplier).toBe(2.5);
  });
});
