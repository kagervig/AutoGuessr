-- AlterTable
ALTER TABLE "Round" ADD COLUMN     "reveal" JSONB;

-- CreateTable
CREATE TABLE "RevealSettings" (
    "type" TEXT NOT NULL,
    "settings" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RevealSettings_pkey" PRIMARY KEY ("type")
);

