// Keeps players signed in. The browser holds a random token, and the database only a hash of it.
import { createHash, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";
import { createCookie } from "./cookies";
import { mergePlayers } from "./merge-players";

export const SIGN_IN_COOKIE = "ag_session";
const SIGN_IN_SECONDS = 60 * 60 * 24 * 90;
const TOKEN_BYTES = 32;

type CookieReader = Pick<NextRequest["cookies"], "get">;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function findSignedInPlayer(cookies: CookieReader): Promise<string | null> {
  const token = cookies.get(SIGN_IN_COOKIE)?.value;
  if (!token) return null;
  const signIn = await prisma.signIn.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { playerId: true, expiresAt: true },
  });
  return signIn && signIn.expiresAt > new Date() ? signIn.playerId : null;
}

/** Signs a browser in, and returns the cookie that says so. */
export async function createSignIn(playerId: string): Promise<string> {
  const token = randomBytes(TOKEN_BYTES).toString("base64url");
  const now = Date.now();
  await prisma.$transaction([
    prisma.signIn.deleteMany({ where: { playerId, expiresAt: { lte: new Date(now) } } }),
    prisma.signIn.create({
      data: { tokenHash: hashToken(token), playerId, expiresAt: new Date(now + SIGN_IN_SECONDS * 1000) },
    }),
  ]);
  return createCookie(SIGN_IN_COOKIE, token, SIGN_IN_SECONDS);
}

export async function endSignIn(cookies: CookieReader): Promise<void> {
  const token = cookies.get(SIGN_IN_COOKIE)?.value;
  if (token) await prisma.signIn.deleteMany({ where: { tokenHash: hashToken(token) } });
}

/**
 * Finds the player for a Google account. The first time, the guest in this browser becomes that player.
 * After that, whatever a guest has earned is added to the account.
 */
export async function findOrCreateAccount(googleId: string, guestId: string | null): Promise<string> {
  try {
    return await prisma.$transaction(async (tx) => {
      const account = await tx.account.findUnique({ where: { googleId }, select: { playerId: true } });
      if (account) {
        if (guestId && guestId !== account.playerId) await mergePlayers(tx, guestId, account.playerId);
        return account.playerId;
      }
      const playerId = guestId ?? crypto.randomUUID();
      await tx.player.createMany({ data: [{ id: playerId }], skipDuplicates: true });
      await tx.account.create({ data: { googleId, playerId } });
      return playerId;
    });
  } catch (error) {
    // Two sign-ins at once, such as in two tabs. The account exists now, so this one joins it.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const account = await prisma.account.findUnique({ where: { googleId }, select: { playerId: true } });
      if (account) return account.playerId;
    }
    throw error;
  }
}
