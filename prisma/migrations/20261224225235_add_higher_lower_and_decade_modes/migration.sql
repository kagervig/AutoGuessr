-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "GameMode" ADD VALUE 'higher_lower';
ALTER TYPE "GameMode" ADD VALUE 'decade';

-- AlterTable
ALTER TABLE "Round" ADD COLUMN     "comparisonImageId" TEXT;

-- AddForeignKey
ALTER TABLE "Round" ADD CONSTRAINT "Round_comparisonImageId_fkey" FOREIGN KEY ("comparisonImageId") REFERENCES "Image"("id") ON DELETE SET NULL ON UPDATE CASCADE;
