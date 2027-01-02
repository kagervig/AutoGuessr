// Works out which player a request is from: the one signed in, or a guest known by a cookie in one browser.
import type { NextRequest } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { createCookie } from "./cookies";
import { findSignedInPlayer } from "./sign-in";

export const GUEST_COOKIE = "ag_player";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 400; // The longest browsers allow
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CookieReader = Pick<NextRequest["cookies"], "get">;

export interface CurrentPlayer {
  id: string;
  isSignedIn: boolean;
}

/** The player a request is from, or null for someone who hasn't played yet. */
export async function getPlayer(cookies: CookieReader): Promise<CurrentPlayer | null> {
  const signedInId = await findSignedInPlayer(cookies);
  if (signedInId) return { id: signedInId, isSignedIn: true };
  const guestId = await toGuestId(cookies.get(GUEST_COOKIE)?.value);
  return guestId ? { id: guestId, isSignedIn: false } : null;
}

export async function getPlayerId(cookies: CookieReader): Promise<string | null> {
  return (await getPlayer(cookies))?.id ?? null;
}

/**
 * The player starting a game: from the cookies, else the id the browser keeps, else a fresh one.
 * The cookies come first because Safari clears a browser's own storage after 7 days away.
 */
export async function getOrCreatePlayer(cookies: CookieReader, browserId: string | null): Promise<CurrentPlayer> {
  const player = await getPlayer(cookies);
  if (player) return player;
  return { id: (await toGuestId(browserId)) ?? crypto.randomUUID(), isSignedIn: false };
}

/** An id is enough to recognize a guest, but never a player with an account: they have to be signed in. */
async function toGuestId(id: string | null | undefined): Promise<string | null> {
  if (!id || !UUID.test(id)) return null;
  const account = await prisma.account.findUnique({ where: { playerId: id }, select: { id: true } });
  return account ? null : id;
}

export async function savePlayer(id: string): Promise<void> {
  await prisma.player.createMany({ data: [{ id }], skipDuplicates: true });
}

/** Lets a guest be recognized next time. Someone signed in already has a cookie of their own. */
export function rememberPlayer(response: Response, { id, isSignedIn }: CurrentPlayer): void {
  if (!isSignedIn) response.headers.append("Set-Cookie", createCookie(GUEST_COOKIE, id, COOKIE_MAX_AGE_SECONDS));
}
