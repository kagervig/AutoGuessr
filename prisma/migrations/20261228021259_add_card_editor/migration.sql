-- CreateEnum
CREATE TYPE "CardReviewStatus" AS ENUM ('approved', 'edited', 'needs_changes');

-- CreateTable
CREATE TABLE "SavedCard" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "settings" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CardReview" (
    "make" TEXT NOT NULL,
    "edition" TEXT NOT NULL,
    "status" "CardReviewStatus" NOT NULL,
    "settings" JSONB NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CardReview_pkey" PRIMARY KEY ("make","edition")
);
