// GET /api/cron/daily-challenge — scheduled generation of today's challenge so
// the archive never has gaps, even on days no player opens the app.
import type { NextRequest } from "next/server";
import { generateChallengesForRange, startOfTodayUTC } from "@/app/lib/daily-challenge";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  // Only local dev may run without a secret; a deployment missing one refuses everyone.
  const isAllowed = secret
    ? request.headers.get("Authorization") === `Bearer ${secret}`
    : process.env.NODE_ENV !== "production";
  if (!isAllowed) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = startOfTodayUTC();
  try {
    // Idempotent: skips the day if the lazy on-open path already created it.
    const result = await generateChallengesForRange(today, today);
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 500 });
  }
}
