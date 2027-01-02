// Keeps the running guess counts that decide how difficult an image is.
import { prisma } from "@/app/lib/prisma";

export async function recordImageResult(imageId: string, isCorrect: boolean): Promise<void> {
  const existing = await prisma.imageStats.findUnique({
    where: { imageId },
    select: { correctGuesses: true, incorrectGuesses: true },
  });
  const correct = (existing?.correctGuesses ?? 0) + (isCorrect ? 1 : 0);
  const incorrect = (existing?.incorrectGuesses ?? 0) + (isCorrect ? 0 : 1);
  const correctRatio = correct / (correct + incorrect);

  await prisma.imageStats.upsert({
    where: { imageId },
    update: {
      ...(isCorrect ? { correctGuesses: { increment: 1 } } : { incorrectGuesses: { increment: 1 } }),
      totalServes: { increment: 1 },
      correctRatio,
    },
    create: { imageId, correctGuesses: correct, incorrectGuesses: incorrect, totalServes: 1, correctRatio },
  });
}
