// GET, PATCH and DELETE /api/player — the current player's profile, changing it, and deleting the account.
import type { NextRequest } from "next/server";
import { findAvatar, isAvatarUnlocked } from "@/app/lib/avatars";
import { clearCookie } from "@/app/lib/cookies";
import { COVERS, isCoverId } from "@/app/lib/covers";
import { getPlayer } from "@/app/lib/player";
import { deletePlayer, getProfile, loadBadges, loadProgress, setUsername, UsernameError } from "@/app/lib/profile";
import { prisma } from "@/app/lib/prisma";
import { SIGN_IN_COOKIE } from "@/app/lib/sign-in";

function reject(error: string, status: number): Response {
  return Response.json({ error }, { status });
}

export async function GET(request: NextRequest) {
  return Response.json(await getProfile(await getPlayer(request.cookies)));
}

export async function PATCH(request: NextRequest) {
  const player = await getPlayer(request.cookies);
  if (!player?.isSignedIn) return reject("Sign in first", 401);
  const { username, coverId, avatarId } = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;

  if (username !== undefined) {
    if (typeof username !== "string") return reject("username must be text", 400);
    try {
      await setUsername(player.id, username.trim());
    } catch (error) {
      if (error instanceof UsernameError) return reject(error.message, 400);
      throw error;
    }
  }
  if (coverId !== undefined) {
    if (!isCoverId(coverId)) return reject("Unknown cover", 400);
    const cover = COVERS.find(({ id }) => id === coverId);
    const { level } = await loadProgress(player.id);
    if (!cover || cover.level > level) return reject("That cover is still locked", 403);
    await prisma.player.update({ where: { id: player.id }, data: { cover: coverId } });
  }
  if (avatarId !== undefined) {
    const avatar = findAvatar(avatarId);
    if (!avatar) return reject("Unknown avatar", 400);
    const [{ level }, badges] = await Promise.all([loadProgress(player.id), loadBadges(player.id)]);
    if (!isAvatarUnlocked(avatar, level, badges)) return reject("That avatar is still locked", 403);
    await prisma.player.update({ where: { id: player.id }, data: { avatar: avatar.id } });
  }
  return Response.json(await getProfile(player));
}

export async function DELETE(request: NextRequest) {
  const player = await getPlayer(request.cookies);
  if (!player?.isSignedIn) return reject("Sign in first", 401);
  await deletePlayer(player.id);
  return new Response(null, { status: 204, headers: { "Set-Cookie": clearCookie(SIGN_IN_COOKIE) } });
}
