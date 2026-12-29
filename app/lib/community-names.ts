// Keeps a player's community suggestions and votes under one name. Guests can type a different one each time.
import type { Prisma } from "@/app/generated/prisma/client";

type Database = Pick<Prisma.TransactionClient, "communityIdentification" | "communityVote" | "$executeRaw">;

/**
 * Finds the rows to drop so that each group keeps only its first.
 *
 * @param rows - Newest first, so that the player's latest word is the one kept.
 */
export function findRepeats<Row extends { id: string }>(rows: Row[], getGroup: (row: Row) => string): Row[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const group = getGroup(row);
    if (seen.has(group)) return true;
    seen.add(group);
    return false;
  });
}

/** Puts everything a player has said under one name. Two answers to the same photo would then clash, so the newest stays. */
export async function renameInCommunity(db: Database, playerId: string, username: string): Promise<void> {
  const newestFirst = [{ createdAt: "desc" }, { id: "asc" }] as const satisfies Prisma.CommunityVoteOrderByWithRelationInput[];
  const suggestions = await db.communityIdentification.findMany({
    where: { playerId }, orderBy: [...newestFirst], select: { id: true, stagingImageId: true },
  });
  const oldSuggestions = findRepeats(suggestions, (suggestion) => suggestion.stagingImageId);
  // Their votes go with them.
  await db.communityIdentification.deleteMany({ where: { id: { in: oldSuggestions.map(({ id }) => id) } } });

  const votes = await db.communityVote.findMany({
    where: { playerId }, orderBy: [...newestFirst], select: { id: true, suggestionId: true },
  });
  const oldVotes = findRepeats(votes, (vote) => vote.suggestionId);
  await db.communityVote.deleteMany({ where: { id: { in: oldVotes.map(({ id }) => id) } } });
  for (const suggestionId of new Set(oldVotes.map((vote) => vote.suggestionId))) await countVotes(db, suggestionId);

  await db.communityIdentification.updateMany({ where: { playerId }, data: { username } });
  await db.communityVote.updateMany({ where: { playerId }, data: { username } });
}

/** Takes a player's names off what they have said. Each gets a name of its own, so none can clash or be linked. */
export async function anonymizeInCommunity(db: Database, playerId: string): Promise<void> {
  await db.$executeRaw`UPDATE "CommunityIdentification" SET "username" = 'deleted_' || gen_random_uuid() WHERE "playerId" = ${playerId}`;
  await db.$executeRaw`UPDATE "CommunityVote" SET "username" = 'deleted_' || gen_random_uuid() WHERE "playerId" = ${playerId}`;
}

async function countVotes(db: Database, suggestionId: string): Promise<void> {
  const [upvotes, downvotes] = await Promise.all([
    db.communityVote.count({ where: { suggestionId, isUpvote: true } }),
    db.communityVote.count({ where: { suggestionId, isUpvote: false } }),
  ]);
  await db.communityIdentification.update({ where: { id: suggestionId }, data: { upvotes, downvotes } });
}
