-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "carStatsId" TEXT;

-- CreateTable
CREATE TABLE "CarStats" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "powerHp" INTEGER NOT NULL,
    "topSpeedKmh" INTEGER NOT NULL,
    "zeroTo100" DOUBLE PRECISION NOT NULL,
    "weightKg" INTEGER NOT NULL,
    "engineCc" INTEGER NOT NULL,
    "marketValueUsd" INTEGER NOT NULL,
    "numberBuilt" INTEGER NOT NULL,
    "ranks" DOUBLE PRECISION[],
    "cardRarity" "Rarity" NOT NULL,
    "isEstimate" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CarStats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CarStats_key_key" ON "CarStats"("key");

-- CreateIndex
CREATE INDEX "Vehicle_carStatsId_idx" ON "Vehicle"("carStatsId");

-- AddForeignKey
ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_carStatsId_fkey" FOREIGN KEY ("carStatsId") REFERENCES "CarStats"("id") ON DELETE SET NULL ON UPDATE CASCADE;

