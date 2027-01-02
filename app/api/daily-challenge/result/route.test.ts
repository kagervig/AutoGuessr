// Tests for GET /api/daily-challenge/result
import { vi, describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({
  prisma: { dailyChallengeSession: { findUnique: vi.fn(), count: vi.fn() } },
}));

import { GET } from "./route";
import { prisma } from "@/app/lib/prisma";

function makeRequest(query = "?sessionId=s-1") {
  return new NextRequest(`http://localhost/api/daily-challenge/result${query}`);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("GET /api/daily-challenge/result", () => {
  it("returns 400 when sessionId is missing", async () => {
    expect((await GET(makeRequest(""))).status).toBe(400);
  });

  it("returns 404 when the session does not exist", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue(null);
    expect((await GET(makeRequest())).status).toBe(404);
  });

  it("returns 409 when the session is unfinished", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({ challengeId: 1, totalScore: null, completedAt: null } as never);
    expect((await GET(makeRequest())).status).toBe(409);
  });

  it("returns the saved score, each round and the current standing", async () => {
    vi.mocked(prisma.dailyChallengeSession.findUnique).mockResolvedValue({ challengeId: 1, totalScore: 9000, roundScores: [900, 0], completedAt: new Date() } as never);
    vi.mocked(prisma.dailyChallengeSession.count).mockResolvedValueOnce(4).mockResolvedValueOnce(20);
    expect(await (await GET(makeRequest())).json()).toEqual({ totalScore: 9000, rounds: [true, false], rank: 5, totalPlayers: 20, topPercent: 25 });
  });
});
