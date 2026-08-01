// Tests for GET /api/leaderboard
import { vi, describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    gameSession: { findMany: vi.fn() },
  },
}));

import { GET } from "./route";
import { prisma } from "@/app/lib/prisma";

function makeSession(overrides: object) {
  return {
    id: "game-1",
    initials: "AAA",
    finalScore: 5000,
    mode: "standard",
    startedAt: new Date("2024-01-15T12:00:00Z"),
    survivalStreak: 0,
    ...overrides,
  };
}

function makeRequest(params?: Record<string, string>) {
  const url = new URL("http://localhost/api/leaderboard");
  if (params) {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  }
  return new NextRequest(url);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.gameSession.findMany).mockResolvedValue([]);
});

describe("GET /api/leaderboard", () => {
  describe("survival mode filtering", () => {
    it("accepts mode=survival as a valid filter", async () => {
      await GET(makeRequest({ mode: "survival" }));
      expect(vi.mocked(prisma.gameSession.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ mode: "survival" }),
        }),
      );
    });

    it("returns an empty array when no survival sessions exist", async () => {
      const res = await GET(makeRequest({ mode: "survival" }));
      const body = await res.json();
      expect(body).toEqual([]);
    });
  });

  describe("survivalStreak in response", () => {
    it("selects survivalStreak from the database on every request", async () => {
      await GET(makeRequest());
      expect(vi.mocked(prisma.gameSession.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({ survivalStreak: true }),
        }),
      );
    });

    it("includes survivalStreak in the response for survival entries", async () => {
      vi.mocked(prisma.gameSession.findMany).mockResolvedValue([
        makeSession({ mode: "survival", survivalStreak: 14 }),
      ] as never);
      const res = await GET(makeRequest({ mode: "survival" }));
      const body = await res.json();
      expect(body[0].survivalStreak).toBe(14);
    });

    it("does not include survivalStreak for non-survival entries", async () => {
      vi.mocked(prisma.gameSession.findMany).mockResolvedValue([
        makeSession({ mode: "standard", survivalStreak: 0 }),
      ] as never);
      const res = await GET(makeRequest({ mode: "standard" }));
      const body = await res.json();
      expect(body[0].survivalStreak).toBeUndefined();
    });
  });

  describe("ranking", () => {
    it("assigns 1-indexed ranks in the order sessions are returned", async () => {
      vi.mocked(prisma.gameSession.findMany).mockResolvedValue([
        makeSession({ id: "g1", initials: "AAA", finalScore: 5000 }),
        makeSession({ id: "g2", initials: "BBB", finalScore: 3000 }),
        makeSession({ id: "g3", initials: "CCC", finalScore: 1000 }),
      ] as never);
      const res = await GET(makeRequest());
      const body = await res.json();
      expect(body.map((e: { rank: number }) => e.rank)).toEqual([1, 2, 3]);
    });
  });

  describe("response shape", () => {
    it("maps session fields to the expected entry shape", async () => {
      vi.mocked(prisma.gameSession.findMany).mockResolvedValue([
        makeSession({ initials: "ZZZ", finalScore: 9999, mode: "hardcore" }),
      ] as never);
      const res = await GET(makeRequest());
      const body = await res.json();
      expect(body[0]).toMatchObject({
        rank: 1,
        initials: "ZZZ",
        score: 9999,
        mode: "hardcore",
        date: expect.any(String),
      });
    });
  });
});
