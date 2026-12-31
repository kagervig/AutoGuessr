/**
 * Backfill daily challenges for every past date so the whole archive is playable.
 *
 * Generates one DailyChallenge per day from DAILY_CHALLENGE_LAUNCH_DATE up to and
 * including yesterday (UTC), skipping dates that already have a challenge. Today's
 * challenge is left to the lazy on-open path and the daily cron.
 *
 * Usage:
 *   npx tsx scripts/backfill-daily-challenges.ts
 *   DOTENV_CONFIG_PATH=.env.local npx tsx scripts/backfill-daily-challenges.ts   # local DB
 */

import "dotenv/config";
import {
  generateChallengesForRange,
  startOfTodayUTC,
} from "../app/lib/daily-challenge";
import { DAILY_CHALLENGE_LAUNCH_DATE } from "../app/lib/constants";

async function main(): Promise<void> {
  const [year, month, day] = DAILY_CHALLENGE_LAUNCH_DATE.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, day));

  const yesterday = startOfTodayUTC();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);

  if (yesterday < start) {
    console.log(
      `Nothing to backfill: launch date ${DAILY_CHALLENGE_LAUNCH_DATE} is not before today.`
    );
    return;
  }

  console.log(
    `Backfilling daily challenges from ${DAILY_CHALLENGE_LAUNCH_DATE} to ${yesterday
      .toISOString()
      .slice(0, 10)}…`
  );

  const { created, skipped } = await generateChallengesForRange(start, yesterday);

  console.log(`Created ${created.length} challenge(s), skipped ${skipped.length} existing.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
