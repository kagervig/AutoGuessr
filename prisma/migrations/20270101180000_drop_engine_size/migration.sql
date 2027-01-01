-- Engine size is no longer a card stat: electric cars have none, so a card has six.
-- A match that played it can't be shown any more. Card battle isn't released, so these are test matches.
DELETE FROM "Battle" WHERE "id" IN (SELECT "battleId" FROM "BattleRound" WHERE "stat" = 'engineCc');

ALTER TYPE "BattleStat" RENAME TO "BattleStat_old";
CREATE TYPE "BattleStat" AS ENUM ('powerHp', 'topSpeedKmh', 'zeroTo100', 'weightKg', 'marketValueUsd', 'numberBuilt');
ALTER TABLE "BattleRound" ALTER COLUMN "stat" TYPE "BattleStat" USING ("stat"::text::"BattleStat");
DROP TYPE "BattleStat_old";

-- Ranks are saved in the order of the stats, so the fifth one goes too.
UPDATE "CarStats" SET "ranks" = "ranks"[1:4] || "ranks"[6:7] WHERE cardinality("ranks") = 7;

ALTER TABLE "CarStats" DROP COLUMN "engineCc";
