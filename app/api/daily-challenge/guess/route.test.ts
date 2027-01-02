// Tests for POST /api/daily-challenge/guess
import { vi, describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("next/server", async (importOriginal) => {
  const mod = await importOriginal<typeof import("next/server")>();
  return { ...mod, after: vi.fn() };
});

vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    dailyChallengeSession: {
      findUnique: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    imageStats: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    vehicle: { findUnique: vi.fn() },
  },
}));

vi.mock("@/app/lib/awards", () => ({ awardDaily: vi.fn(), tryAward: (award: () => Promise<void>) => award() }));
vi.mock("@/app/lib/game", () => ({ scoreRound: vi.fn() }));

import { POST } from "./route";
import { prisma } from "@/app/lib/prisma";
import { scoreRound } from "@/app/lib/game";

const SCORING = {
  makePoints: 300,
  modelPoints: 400,
  yearBonus: null,
  timeBonus: 0,
  modeMultiplier: 1.7,
  dailyDiscoveryBonus: 0,
  pointsEarned: 1190,
};

const VEHICLE = { make: "Toyota", model: "Supra", year: 1993, countryOfOrigin: "Japan", rarity: "rare" };

const NO_BONUSES = { isHardcore: false, isCotd: false, isRareFind: false };

const SESSION = {
  answerVehicleIds: Array.from({ length: 10 }, (_, i) => `v-${i + 1}`),
  roundBonuses: Array.from({ length: 10 }, () => ({ ...NO_BONUSES })),
  roundScores: [] as number[],
  guessVehicleIds: [] as string[],
  completedAt: null,
  challengeId: 1,
  challenge: { imageIds: Array.from({ length: 10 }, (_, i) => `img-${i + 1}`) },
};

function makeRequest(body: object) {
  return new NextRequest("http://localhost/api/daily-challenge/guess", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue(SESSION as never);
  vi.mocked(prisma.dailyChallengeSession.update).mockResolvedValue({} as never);
  vi.mocked(prisma.dailyChallengeSession.count).mockResolvedValue(0);
  vi.mocked(scoreRound).mockReturnValue(SCORING as never);
  vi.mocked(prisma.vehicle.findUnique).mockResolvedValue(VEHICLE as never);
});

describe("POST /api/daily-challenge/guess", () => {
  it("returns 400 when sessionId is missing", async () => {
    const res = await POST(makeRequest({ roundIndex: 0, vehicleId: "v-1" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when roundIndex is missing", async () => {
    const res = await POST(makeRequest({ sessionId: "s-1", vehicleId: "v-1" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when vehicleId is missing", async () => {
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0 }));
    expect(res.status).toBe(400);
  });

  it("scores an explicit give-up as zero", async () => {
    const game = await vi.importActual<typeof import("@/app/lib/game")>("@/app/lib/game");
    vi.mocked(scoreRound).mockImplementation(game.scoreRound);
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, gaveUp: true }));
    const body = await res.json();
    expect(body).toMatchObject({ correct: false, score: 0, correctVehicleId: "v-1" });
  });

  it("returns 404 when session not found", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue(null);
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
    expect(res.status).toBe(404);
  });

  it("returns the saved final result when the last round is sent again", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
      ...SESSION,
      roundScores: Array.from({ length: 10 }, () => 1000),
      totalScore: 10000,
      completedAt: new Date(),
    } as never);
    vi.mocked(prisma.dailyChallengeSession.count).mockResolvedValueOnce(0).mockResolvedValueOnce(4);
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 9, vehicleId: "v-10" }));
    expect(await res.json()).toMatchObject({ isFinal: true, totalScore: 10000, rank: 1, totalPlayers: 4 });
  });

  it("returns 400 when roundIndex is out of range", async () => {
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 10, vehicleId: "v-1" }));
    expect(res.status).toBe(400);
  });

  describe("when the round already has a saved guess", () => {
    beforeEach(() => {
      vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
        ...SESSION,
        roundScores: [1190],
      } as never);
    });

    it("returns the saved score whatever answer is sent", async () => {
      const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-wrong" }));
      expect(await res.json()).toMatchObject({ correct: true, correctVehicleId: "v-1", score: 1190, isFinal: false });
    });

    it("does not write to the session again", async () => {
      await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
      expect(prisma.dailyChallengeSession.update).not.toHaveBeenCalled();
    });
  });

  it("returns 400 when rounds guessed out of order", async () => {
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 2, vehicleId: "v-3" }));
    expect(res.status).toBe(400);
  });

  it("returns correct=true and correctVehicleId on a correct guess", async () => {
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.correct).toBe(true);
    expect(body.correctVehicleId).toBe("v-1");
  });

  it("returns correct=false on an incorrect guess", async () => {
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-wrong" }));
    const body = await res.json();
    expect(body.correct).toBe(false);
    expect(body.correctVehicleId).toBe("v-1");
  });

  it.each([
    ["a mid-game round", { roundIndex: 0, vehicleId: "v-1" }, []],
    ["an incorrect guess", { roundIndex: 0, vehicleId: "v-wrong" }, []],
    ["the final round", { roundIndex: 9, vehicleId: "v-10" }, Array.from({ length: 9 }, () => 1000)],
    ["a round sent again", { roundIndex: 0, vehicleId: "v-1" }, [1190]],
  ])("returns the details of the correct car for %s", async (_name, guess, roundScores) => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({ ...SESSION, roundScores } as never);
    const res = await POST(makeRequest({ sessionId: "s-1", ...guess }));
    expect((await res.json()).vehicle).toEqual(VEHICLE);
  });

  it("shows the card's own rarity when the car has stats", async () => {
    vi.mocked(prisma.vehicle.findUnique).mockResolvedValue({ ...VEHICLE, carStats: { cardRarity: "common" } } as never);
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
    expect((await res.json()).vehicle.rarity).toBe("common");
  });

  it("looks up the correct car, not the guessed one", async () => {
    await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-wrong" }));
    expect(prisma.vehicle.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "v-1" } }));
  });

  it("keeps the car's details out of an out-of-order response", async () => {
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 2, vehicleId: "v-3" }));
    expect(await res.json()).not.toHaveProperty("vehicle");
  });

  it("returns no bonuses on an incorrect guess even when flags are set", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
      ...SESSION,
      roundBonuses: [{ isHardcore: true, isCotd: true, isRareFind: true }, ...SESSION.roundBonuses.slice(1)],
    } as never);
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-wrong" }));
    const body = await res.json();
    expect(body.bonusesEarned).toEqual([]);
  });

  it("includes hardcore bonus on correct guess with isHardcore flag", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
      ...SESSION,
      roundBonuses: [{ isHardcore: true, isCotd: false, isRareFind: false }, ...SESSION.roundBonuses.slice(1)],
    } as never);
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
    const body = await res.json();
    expect(body.bonusesEarned).toContainEqual({ type: "hardcore", points: 1000 });
    expect(body.score).toBe(SCORING.pointsEarned + 1000);
  });

  it("includes cotd bonus on correct guess with isCotd flag", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
      ...SESSION,
      roundBonuses: [{ isHardcore: false, isCotd: true, isRareFind: false }, ...SESSION.roundBonuses.slice(1)],
    } as never);
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
    const body = await res.json();
    expect(body.bonusesEarned).toContainEqual({ type: "cotd", points: 1000 });
    expect(body.score).toBe(SCORING.pointsEarned + 1000);
  });

  it("includes rareFind bonus on correct guess with isRareFind flag", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
      ...SESSION,
      roundBonuses: [{ isHardcore: false, isCotd: false, isRareFind: true }, ...SESSION.roundBonuses.slice(1)],
    } as never);
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
    const body = await res.json();
    expect(body.bonusesEarned).toContainEqual({ type: "rareFind", points: 1000 });
    expect(body.score).toBe(SCORING.pointsEarned + 1000);
  });

  it("stacks multiple bonuses", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
      ...SESSION,
      roundBonuses: [{ isHardcore: true, isCotd: true, isRareFind: true }, ...SESSION.roundBonuses.slice(1)],
    } as never);
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
    const body = await res.json();
    expect(body.bonusesEarned).toHaveLength(3);
    expect(body.score).toBe(SCORING.pointsEarned + 3000);
  });

  it("non-final round returns isFinal=false with no totalScore or rank", async () => {
    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
    const body = await res.json();
    expect(body.isFinal).toBe(false);
    expect(body.totalScore).toBeUndefined();
    expect(body.rank).toBeUndefined();
  });

  it("final round returns isFinal=true with totalScore, rank, totalPlayers, topPercent", async () => {
    const existingScores = Array.from({ length: 9 }, () => 1000);
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
      ...SESSION,
      roundScores: existingScores,
    } as never);
    // 2 players scored higher, 10 total completed
    vi.mocked(prisma.dailyChallengeSession.count)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(10);

    const res = await POST(makeRequest({ sessionId: "s-1", roundIndex: 9, vehicleId: "v-10" }));
    const body = await res.json();
    expect(body.isFinal).toBe(true);
    expect(body.totalScore).toBe(9000 + SCORING.pointsEarned);
    expect(body.rank).toBe(3);
    expect(body.totalPlayers).toBe(10);
    expect(body.topPercent).toBe(30);
  });

  it("updates session roundScores after a guess", async () => {
    await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-1" }));
    expect(vi.mocked(prisma.dailyChallengeSession.update)).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ roundScores: [SCORING.pointsEarned] }),
      })
    );
  });

  it("sets completedAt and totalScore on final round update", async () => {
    const existingScores = Array.from({ length: 9 }, () => 1000);
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
      ...SESSION,
      roundScores: existingScores,
    } as never);

    await POST(makeRequest({ sessionId: "s-1", roundIndex: 9, vehicleId: "v-10" }));
    expect(vi.mocked(prisma.dailyChallengeSession.update)).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          completedAt: expect.any(Date),
          totalScore: 9000 + SCORING.pointsEarned,
        }),
      })
    );
  });

  describe("time left, which breaks ties", () => {
    async function getSavedTime(body: object) {
      vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({ ...SESSION, timeRemainingMs: 5_000 } as never);
      await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, ...body }));
      return vi.mocked(prisma.dailyChallengeSession.update).mock.calls[0][0].data.timeRemainingMs;
    }

    it("adds the time left after a correct answer", async () => {
      expect(await getSavedTime({ vehicleId: "v-1", timeTakenMs: 10_000 })).toBe(25_000);
    });

    it("adds nothing for a wrong answer, however fast", async () => {
      expect(await getSavedTime({ vehicleId: "v-2", timeTakenMs: 1_000 })).toBe(5_000);
    });

    it("never adds more than a full round", async () => {
      expect(await getSavedTime({ vehicleId: "v-1", timeTakenMs: -60_000 })).toBe(35_000);
    });
  });

  it("writes the guessed vehicleId to guessVehicleIds on update", async () => {
    await POST(makeRequest({ sessionId: "s-1", roundIndex: 0, vehicleId: "v-wrong" }));
    expect(vi.mocked(prisma.dailyChallengeSession.update)).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ guessVehicleIds: ["v-wrong"] }),
      })
    );
  });

  it.each([
    ["the player gives up", { guessVehicleIds: ["v-1"] }, { gaveUp: true }, ["v-1", ""]],
    ["earlier guesses were not kept", { guessVehicleIds: [] }, { vehicleId: "v-2" }, ["", "v-2"]],
  ])("keeps guesses in step with their rounds when %s", async (_, saved, answer, expected) => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({ ...SESSION, roundScores: [1190], ...saved } as never);
    await POST(makeRequest({ sessionId: "s-1", roundIndex: 1, ...answer }));
    expect(vi.mocked(prisma.dailyChallengeSession.update).mock.calls[0][0].data.guessVehicleIds).toEqual(expected);
  });

  it("appends to existing guessVehicleIds in a mid-session round", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({
      ...SESSION,
      roundScores: [1190],
      guessVehicleIds: ["v-1"],
    } as never);
    await POST(makeRequest({ sessionId: "s-1", roundIndex: 1, vehicleId: "v-wrong" }));
    expect(vi.mocked(prisma.dailyChallengeSession.update)).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ guessVehicleIds: ["v-1", "v-wrong"] }),
      })
    );
  });
});
