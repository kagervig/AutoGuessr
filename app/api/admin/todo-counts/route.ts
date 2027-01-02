// Counts the items waiting on the admin pages that have a queue.
import type { TodoCounts } from "@/app/admin/_components/admin-pages";
import { prisma } from "@/app/lib/prisma";

export async function GET() {
  const [pendingCount, reportedImages] = await Promise.all([
    prisma.stagingImage.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.imageReport.findMany({ distinct: ["imageId"], select: { imageId: true } }),
  ]);
  const counts: TodoCounts = { "review-queue": pendingCount, "player-reports": reportedImages.length };
  return Response.json(counts);
}
