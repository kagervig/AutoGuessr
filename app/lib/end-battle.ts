// Ends the match a player left unfinished, because they can only have one.
import type { Prisma } from "@/app/generated/prisma/client";

/** It counts as a loss. */
export async function endUnfinishedBattle(tx: Pick<Prisma.TransactionClient, "battle">, playerId: string): Promise<void> {
  await tx.battle.updateMany({ where: { playerId, endedAt: null }, data: { isWon: false, endedAt: new Date() } });
}
