-- CreateEnum
CREATE TYPE "GrantKind" AS ENUM ('starter', 'battle', 'level');

-- AlterTable
ALTER TABLE "PlayerCard" ADD COLUMN     "grantId" TEXT,
ADD COLUMN     "isHolo" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CardGrant" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "kind" "GrantKind" NOT NULL,
    "key" TEXT NOT NULL,
    "imageIds" TEXT[],
    "isHolo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" TIMESTAMP(3),

    CONSTRAINT "CardGrant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CardGrant_playerId_key_key" ON "CardGrant"("playerId", "key");

-- AddForeignKey
ALTER TABLE "PlayerCard" ADD CONSTRAINT "PlayerCard_grantId_fkey" FOREIGN KEY ("grantId") REFERENCES "CardGrant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CardGrant" ADD CONSTRAINT "CardGrant_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

