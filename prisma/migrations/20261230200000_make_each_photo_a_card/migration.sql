-- DropIndex
DROP INDEX "PlayerCard_playerId_vehicleId_key";

-- CreateIndex
CREATE UNIQUE INDEX "PlayerCard_playerId_imageId_key" ON "PlayerCard"("playerId", "imageId");

