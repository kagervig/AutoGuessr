// A player's profile: their name, level, badges and binder cover, and changing or deleting them.
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";
import { toAvatarId, type AvatarId } from "./avatars";
import type { BadgeTier, EarnedBadge } from "./badges";
import { getCover, type CoverId } from "./covers";
import { canSignIn } from "./google";
import { getLevelProgress, type LevelProgress } from "./levels";
import type { CurrentPlayer } from "./player";
import { getUsernameProblem, toUsernameKey } from "./usernames";

export interface Profile {
  isSignedIn: boolean;
  /** Whether this site is set up for signing in. */
  canSignIn: boolean;
  /** Null until the player chooses one. */
  username: string | null;
  progress: LevelProgress;
  coverId: CoverId;
  avatarId: AvatarId;
}

/** A name that can't be used. The message is for the player. */
export class UsernameError extends Error {}

export async function loadProgress(playerId: string): Promise<LevelProgress> {
  const { _sum } = await prisma.xpEvent.aggregate({ where: { playerId }, _sum: { amount: true } });
  return getLevelProgress(_sum.amount ?? 0);
}

export async function getProfile(player: CurrentPlayer | null): Promise<Profile> {
  const [saved, progress] = await Promise.all([
    player && prisma.player.findUnique({
      where: { id: player.id }, select: { username: true, usernameKey: true, cover: true, avatar: true },
    }),
    player ? loadProgress(player.id) : getLevelProgress(0),
  ]);
  return {
    isSignedIn: player?.isSignedIn ?? false,
    canSignIn: canSignIn(),
    // Players from before names could be chosen have an id in place of a name.
    username: saved?.usernameKey ? saved.username : null,
    progress,
    coverId: getCover(saved?.cover ?? null, progress.level).id,
    avatarId: toAvatarId(saved?.avatar ?? null),
  };
}

export async function loadBadges(playerId: string): Promise<EarnedBadge[]> {
  const badges = await prisma.playerBadge.findMany({ where: { playerId }, select: { badgeId: true, tier: true } });
  return badges.map(({ badgeId, tier }) => ({ id: badgeId, tier: tier as BadgeTier }));
}

export async function setUsername(playerId: string, username: string): Promise<void> {
  const problem = getUsernameProblem(username);
  if (problem) throw new UsernameError(problem);
  if (await isUsedInCommunity(playerId, username)) throw new UsernameError("That name is taken.");
  try {
    await prisma.$transaction([
      prisma.player.update({ where: { id: playerId }, data: { username, usernameKey: toUsernameKey(username) } }),
      prisma.communityIdentification.updateMany({ where: { playerId }, data: { username } }),
      prisma.communityVote.updateMany({ where: { playerId }, data: { username } }),
    ]);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new UsernameError("That name is taken.");
    }
    throw error;
  }
}

/** Guests can type any free name in Community, so someone else may already be known by this one. */
async function isUsedInCommunity(playerId: string, username: string): Promise<boolean> {
  const where: Prisma.CommunityIdentificationWhereInput & Prisma.CommunityVoteWhereInput = {
    username: { equals: username, mode: "insensitive" },
    OR: [{ playerId: null }, { playerId: { not: playerId } }],
  };
  const [suggestion, vote] = await Promise.all([
    prisma.communityIdentification.findFirst({ where, select: { id: true } }),
    prisma.communityVote.findFirst({ where, select: { id: true } }),
  ]);
  return Boolean(suggestion ?? vote);
}

/** Null when the name belongs to a player other than this one. */
export async function getCommunityName(player: CurrentPlayer | null, typed: string): Promise<string | null> {
  const [own, holder] = await Promise.all([
    player && prisma.player.findUnique({ where: { id: player.id }, select: { username: true, usernameKey: true } }),
    prisma.player.findUnique({ where: { usernameKey: toUsernameKey(typed) }, select: { id: true } }),
  ]);
  if (own?.usernameKey && own.username) return own.username;
  return holder ? null : typed.trim();
}

/** Removes the player and everything that identifies them. Scores stay in the totals without a name. */
export async function deletePlayer(playerId: string): Promise<void> {
  const username = `deleted_${crypto.randomUUID().slice(0, 8)}`;
  await prisma.$transaction([
    prisma.communityIdentification.updateMany({ where: { playerId }, data: { username } }),
    prisma.communityVote.updateMany({ where: { playerId }, data: { username } }),
    prisma.gameSession.updateMany({ where: { playerId }, data: { initials: null } }),
    prisma.playerStats.deleteMany({ where: { playerId } }),
    prisma.playerDimensionStats.deleteMany({ where: { playerId } }),
    // Sign-ins, cards, XP and badges go with the player.
    prisma.player.delete({ where: { id: playerId } }),
  ]);
}
