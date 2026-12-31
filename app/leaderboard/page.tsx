import type { Metadata } from "next";
import { PodiumLeaderboard } from "@/app/_components/Leaderboard/PodiumLeaderboard";
import { getEnabledModes } from "@/app/lib/feature-flags-server";
import { GameMode } from "@/app/lib/constants";
import type { BoardId } from "@/app/lib/leaderboard";

export const metadata: Metadata = { title: "Autoguessr — Leaderboard" };

interface SearchParams {
  // ResultsScreen still links /leaderboard?mode=<mode>; it chooses the starting board.
  mode?: string;
  board?: string;
}

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { mode, board } = await searchParams;
  const enabledModes = await getEnabledModes();
  const wanted = board ?? mode;
  const initialBoard: BoardId = enabledModes.find((m) => m === wanted) ?? (enabledModes[0] ?? GameMode.Daily);

  return <PodiumLeaderboard initialBoard={initialBoard} enabledModes={enabledModes} />;
}
