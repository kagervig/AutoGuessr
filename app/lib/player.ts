// Recognizes a player by a cookie. There is no sign-in, so a player is one browser.
import type { NextRequest } from "next/server";
import { prisma } from "@/app/lib/prisma";

const PLAYER_COOKIE = "ag_player";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 400; // The longest browsers allow
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type CookieReader = Pick<NextRequest["cookies"], "get">;

export function readPlayerId(cookies: CookieReader): string | null {
  const id = cookies.get(PLAYER_COOKIE)?.value;
  return id && UUID.test(id) ? id : null;
}

/**
 * The player's id: from the cookie, else the one the browser keeps, else a fresh one.
 * The cookie comes first because Safari clears a browser's own storage after 7 days away.
 */
export function toPlayerId(cookies: CookieReader, browserId: string | null): string {
  return readPlayerId(cookies) ?? (browserId && UUID.test(browserId) ? browserId : crypto.randomUUID());
}

export async function savePlayer(id: string): Promise<void> {
  await prisma.player.createMany({ data: [{ id }], skipDuplicates: true });
}

export function createPlayerCookie(id: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${PLAYER_COOKIE}=${id}; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE_SECONDS}; Path=/${secure}`;
}
