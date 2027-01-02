-- AlterTable
ALTER TABLE "Player" ALTER COLUMN "username" DROP NOT NULL;

-- AlterTable
ALTER TABLE "DailyChallengeSession" ADD COLUMN     "cardsPickedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PlayerCard" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "imageId" TEXT,
    "dailySessionId" TEXT,
    "earnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlayerCard_vehicleId_idx" ON "PlayerCard"("vehicleId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerCard_playerId_vehicleId_key" ON "PlayerCard"("playerId", "vehicleId");

-- AddForeignKey
ALTER TABLE "PlayerCard" ADD CONSTRAINT "PlayerCard_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerCard" ADD CONSTRAINT "PlayerCard_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerCard" ADD CONSTRAINT "PlayerCard_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "Image"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerCard" ADD CONSTRAINT "PlayerCard_dailySessionId_fkey" FOREIGN KEY ("dailySessionId") REFERENCES "DailyChallengeSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

