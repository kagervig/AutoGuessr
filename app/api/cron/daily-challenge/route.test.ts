// Tests for GET /api/cron/daily-challenge
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/daily-challenge", () => ({
  generateChallengesForRange: vi.fn(),
  startOfTodayUTC: vi.fn(() => new Date("2026-12-30T00:00:00.000Z")),
}));

import { GET } from "./route";
import { generateChallengesForRange } from "@/app/lib/daily-challenge";

const GENERATE_RESULT = { created: [{ id: 42 }], skipped: [] };

function makeRequest(authHeader?: string) {
  return new NextRequest("http://localhost/api/cron/daily-challenge", {
    method: "GET",
    headers: authHeader ? { Authorization: authHeader } : {},
  });
}

const originalSecret = process.env.CRON_SECRET;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(generateChallengesForRange).mockResolvedValue(GENERATE_RESULT as never);
});

afterEach(() => {
  if (originalSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalSecret;
});

describe("GET /api/cron/daily-challenge", () => {
  it("generates today's challenge and returns 200 when the bearer token matches", async () => {
    process.env.CRON_SECRET = "s3cret";
    const res = await GET(makeRequest("Bearer s3cret"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual(GENERATE_RESULT);
  });

  it("generates for today's UTC date as a single-day range", async () => {
    process.env.CRON_SECRET = "s3cret";
    await GET(makeRequest("Bearer s3cret"));
    const today = new Date("2026-12-30T00:00:00.000Z");
    expect(vi.mocked(generateChallengesForRange)).toHaveBeenCalledWith(today, today);
  });

  it("returns 401 when the bearer token is wrong", async () => {
    process.env.CRON_SECRET = "s3cret";
    const res = await GET(makeRequest("Bearer wrong"));
    expect(res.status).toBe(401);
    expect(vi.mocked(generateChallengesForRange)).not.toHaveBeenCalled();
  });

  it("returns 401 when the Authorization header is missing", async () => {
    process.env.CRON_SECRET = "s3cret";
    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
    expect(vi.mocked(generateChallengesForRange)).not.toHaveBeenCalled();
  });

  it("skips auth when CRON_SECRET is not configured (local dev)", async () => {
    delete process.env.CRON_SECRET;
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    expect(vi.mocked(generateChallengesForRange)).toHaveBeenCalledOnce();
  });

  it("refuses every request in production when CRON_SECRET is not configured", async () => {
    delete process.env.CRON_SECRET;
    vi.stubEnv("NODE_ENV", "production");
    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
    expect(vi.mocked(generateChallengesForRange)).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("returns 500 when generation fails", async () => {
    process.env.CRON_SECRET = "s3cret";
    vi.mocked(generateChallengesForRange).mockRejectedValue(new Error("not enough images"));
    const res = await GET(makeRequest("Bearer s3cret"));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("not enough images");
  });
});
