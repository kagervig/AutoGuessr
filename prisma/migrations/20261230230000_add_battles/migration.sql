-- CreateEnum
CREATE TYPE "BattleMode" AS ENUM ('easy', 'blind');

-- CreateEnum
CREATE TYPE "BattleStat" AS ENUM ('powerHp', 'topSpeedKmh', 'zeroTo100', 'weightKg', 'engineCc', 'marketValueUsd', 'numberBuilt');

-- CreateEnum
CREATE TYPE "BattleCall" AS ENUM ('higher', 'lower');

-- CreateEnum
CREATE TYPE "BattleResult" AS ENUM ('win', 'lose', 'draw');

-- CreateTable
CREATE TABLE "Battle" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "mode" "BattleMode" NOT NULL,
    "handCarIds" TEXT[],
    "handImageIds" TEXT[],
    "deckSize" INTEGER NOT NULL,
    "isWon" BOOLEAN,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "Battle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BattleRound" (
    "battleId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "rivalCarId" TEXT NOT NULL,
    "rivalImageId" TEXT NOT NULL,
    "carId" TEXT,
    "stat" "BattleStat",
    "call" "BattleCall",
    "result" "BattleResult",
    "playedAt" TIMESTAMP(3),

    CONSTRAINT "BattleRound_pkey" PRIMARY KEY ("battleId","sequence")
);

-- CreateIndex
CREATE INDEX "Battle_playerId_startedAt_idx" ON "Battle"("playerId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BattleRound_battleId_stat_key" ON "BattleRound"("battleId", "stat");

-- CreateIndex
CREATE UNIQUE INDEX "BattleRound_battleId_carId_key" ON "BattleRound"("battleId", "carId");

-- AddForeignKey
ALTER TABLE "Battle" ADD CONSTRAINT "Battle_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BattleRound" ADD CONSTRAINT "BattleRound_battleId_fkey" FOREIGN KEY ("battleId") REFERENCES "Battle"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- One unfinished match per player. Prisma can't express an index with a condition.
CREATE UNIQUE INDEX "Battle_one_unfinished_per_player" ON "Battle"("playerId") WHERE "endedAt" IS NULL;
