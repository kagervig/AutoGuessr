// Tests for recognizing a player by cookie.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({ prisma: { player: { createMany: vi.fn() } } }));

import { prisma } from "@/app/lib/prisma";
import { createPlayerCookie, readPlayerId, savePlayer, toPlayerId } from "./player";

const COOKIE_ID = "11111111-1111-4111-8111-111111111111";
const BROWSER_ID = "22222222-2222-4222-8222-222222222222";

function makeRequest(cookie?: string) {
  return new NextRequest("http://localhost/api", { headers: cookie ? { Cookie: cookie } : {} });
}

beforeEach(() => vi.clearAllMocks());

describe("readPlayerId", () => {
  it("returns the id in the cookie", () => {
    expect(readPlayerId(makeRequest(`ag_player=${COOKIE_ID}`).cookies)).toBe(COOKIE_ID);
  });

  it("returns null when there is no cookie", () => {
    expect(readPlayerId(makeRequest().cookies)).toBeNull();
  });

  it("refuses a cookie that is not a UUID", () => {
    expect(readPlayerId(makeRequest("ag_player=someone").cookies)).toBeNull();
  });
});

describe("toPlayerId", () => {
  it("prefers the cookie to the id the browser sends", () => {
    expect(toPlayerId(makeRequest(`ag_player=${COOKIE_ID}`).cookies, BROWSER_ID)).toBe(COOKIE_ID);
  });

  it("accepts the browser's id when there is no cookie", () => {
    expect(toPlayerId(makeRequest().cookies, BROWSER_ID)).toBe(BROWSER_ID);
  });

  it("makes an id when the browser's is not a UUID", () => {
    expect(toPlayerId(makeRequest().cookies, "' OR 1=1")).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("savePlayer", () => {
  it("leaves a player who is already saved alone", async () => {
    await savePlayer(COOKIE_ID);
    expect(prisma.player.createMany).toHaveBeenCalledWith({ data: [{ id: COOKIE_ID }], skipDuplicates: true });
  });
});

describe("createPlayerCookie", () => {
  it("can't be read by scripts and lasts 400 days", () => {
    expect(createPlayerCookie(COOKIE_ID)).toBe(
      `ag_player=${COOKIE_ID}; HttpOnly; SameSite=Lax; Max-Age=34560000; Path=/`,
    );
  });

  it("is only sent over HTTPS in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(createPlayerCookie(COOKIE_ID)).toMatch(/; Secure$/);
    vi.unstubAllEnvs();
  });
});
