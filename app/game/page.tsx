import type { Metadata } from "next";
import { redirect } from "next/navigation";
import GameScreen from "../_components/GameScreen";
import DailyChallengeScreen from "../_components/DailyChallengeScreen";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";
import { isFeatureEnabled } from "@/app/lib/feature-flags-server";

export const metadata: Metadata = { title: "Autoguessr — Play" };

interface Props {
  searchParams: Promise<{ mode?: string; username?: string; filter?: string; date?: string; reveal?: string }>;
}

export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  if (!params.mode) redirect("/");

  if (params.mode === "daily") {
    return (
      <DailyChallengeScreen
        username={params.username ?? ""}
        date={params.date}
      />
    );
  }

  const isMosaic = params.reveal
    ? params.reveal !== "tiles"
    : await isFeatureEnabled(FEATURE_FLAG_KEY.HardcoreMosaic);

  return (
    <GameScreen
      mode={params.mode}
      username={params.username ?? ""}
      filter={params.filter ?? ""}
      revealVariant={isMosaic ? "mosaic" : "tiles"}
    />
  );
}
