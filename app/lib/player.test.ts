// Tests for working out which player a request is from.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({
  prisma: { player: { createMany: vi.fn() }, account: { findUnique: vi.fn() }, signIn: { findUnique: vi.fn() } },
}));

import { prisma } from "@/app/lib/prisma";
import { getOrCreatePlayer, getPlayer, rememberPlayer, savePlayer } from "./player";

const GUEST = "11111111-1111-4111-8111-111111111111";
const BROWSER = "22222222-2222-4222-8222-222222222222";
const TOMORROW = new Date(Date.now() + 86_400_000);

function readCookies(cookie?: string) {
  return new NextRequest("http://localhost/api", { headers: cookie ? { Cookie: cookie } : {} }).cookies;
}

function useSignIn(expiresAt = TOMORROW) {
  vi.mocked(prisma.signIn.findUnique).mockResolvedValue({ playerId: "member", expiresAt } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.signIn.findUnique).mockResolvedValue(null);
  vi.mocked(prisma.account.findUnique).mockResolvedValue(null);
});

describe("getPlayer", () => {
  it("knows nobody without a cookie", async () => {
    expect(await getPlayer(readCookies())).toBeNull();
  });

  it("recognizes a guest", async () => {
    expect(await getPlayer(readCookies(`ag_player=${GUEST}`))).toEqual({ id: GUEST, isSignedIn: false });
  });

  it("refuses a guest cookie that is not a UUID", async () => {
    expect(await getPlayer(readCookies("ag_player=someone"))).toBeNull();
  });

  it("refuses a guest cookie holding the id of a player with an account", async () => {
    vi.mocked(prisma.account.findUnique).mockResolvedValue({ id: "account" } as never);
    expect(await getPlayer(readCookies(`ag_player=${GUEST}`))).toBeNull();
  });

  it("prefers the player signed in", async () => {
    useSignIn();
    expect(await getPlayer(readCookies(`ag_session=token; ag_player=${GUEST}`))).toEqual({ id: "member", isSignedIn: true });
  });

  it("ignores a sign-in that has run out", async () => {
    useSignIn(new Date(Date.now() - 1000));
    expect(await getPlayer(readCookies("ag_session=token"))).toBeNull();
  });

  it("looks a sign-in up by a hash, never by the token itself", async () => {
    await getPlayer(readCookies("ag_session=token"));
    expect(vi.mocked(prisma.signIn.findUnique).mock.calls[0][0].where.tokenHash).toBe(
      "3c469e9d6c5875d37a43f353d4f88e61fcf812c66eee3457465a40b0da4153e0",
    );
  });
});

describe("getOrCreatePlayer", () => {
  it("prefers the cookie to the id the browser sends", async () => {
    expect((await getOrCreatePlayer(readCookies(`ag_player=${GUEST}`), BROWSER)).id).toBe(GUEST);
  });

  it("accepts the browser's id when there is no cookie", async () => {
    expect((await getOrCreatePlayer(readCookies(), BROWSER)).id).toBe(BROWSER);
  });

  it("makes a new player rather than hand over one with an account", async () => {
    vi.mocked(prisma.account.findUnique).mockResolvedValue({ id: "account" } as never);
    expect((await getOrCreatePlayer(readCookies(), BROWSER)).id).not.toBe(BROWSER);
  });

  it("makes an id when the browser's is not a UUID", async () => {
    expect((await getOrCreatePlayer(readCookies(), "' OR 1=1")).id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("savePlayer", () => {
  it("leaves a player who is already saved alone", async () => {
    await savePlayer(GUEST);
    expect(prisma.player.createMany).toHaveBeenCalledWith({ data: [{ id: GUEST }], skipDuplicates: true });
  });
});

describe("rememberPlayer", () => {
  it("gives a guest a cookie that scripts can't read", () => {
    const response = new Response();
    rememberPlayer(response, { id: GUEST, isSignedIn: false });
    expect(response.headers.get("Set-Cookie")).toBe(
      `ag_player=${GUEST}; HttpOnly; SameSite=Lax; Max-Age=34560000; Path=/`,
    );
  });

  it("is only sent over HTTPS in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = new Response();
    rememberPlayer(response, { id: GUEST, isSignedIn: false });
    expect(response.headers.get("Set-Cookie")).toMatch(/; Secure$/);
    vi.unstubAllEnvs();
  });

  it("never puts a signed-in player's id in the guest cookie", () => {
    const response = new Response();
    rememberPlayer(response, { id: "member", isSignedIn: true });
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });
});
