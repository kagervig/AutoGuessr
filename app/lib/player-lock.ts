// Makes requests from one player take turns, so two at once can't both do something that happens once.
import type { Prisma } from "@/app/generated/prisma/client";

/** Holds the player until the transaction ends. */
export async function lockPlayer(tx: Pick<Prisma.TransactionClient, "$queryRaw">, playerId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Player" WHERE id = ${playerId} FOR UPDATE`;
}
