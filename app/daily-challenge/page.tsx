// The daily challenge calendar, for today's date in UTC.
import type { Metadata } from "next";
import { connection } from "next/server";
import { DailyCalendar } from "@/app/_components/DailyCalendar";

export const metadata: Metadata = { title: "Autoguessr — Daily Challenges" };

export default async function Page() {
  // Without this the page would be built once and keep that day's date.
  await connection();
  return <DailyCalendar today={new Date().toISOString().slice(0, 10)} />;
}
