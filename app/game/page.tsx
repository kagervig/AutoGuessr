import type { Metadata } from "next";
import { redirect } from "next/navigation";
import GameScreen from "../_components/GameScreen";
import DailyChallengeScreen from "../_components/DailyChallengeScreen";
import { RETIRED_MODES } from "@/app/lib/constants";
import { getPackColor } from "@/app/lib/pack-colors-server";

export const metadata: Metadata = { title: "Autoguessr — Play" };

interface Props {
  searchParams: Promise<{ mode?: string; username?: string; date?: string }>;
}

export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  if (!params.mode || params.mode in RETIRED_MODES) redirect("/");

  if (params.mode === "daily") {
    return (
      <DailyChallengeScreen
        username={params.username ?? ""}
        date={params.date}
        packColor={await getPackColor(params.date ?? new Date().toISOString().slice(0, 10))}
      />
    );
  }

  return (
    <GameScreen
      mode={params.mode}
      username={params.username ?? ""}
      packColor={await getPackColor(new Date().toISOString().slice(0, 10))}
    />
  );
}
