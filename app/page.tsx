import type { Metadata } from "next";
import HomeScreen from "./_components/HomeScreen";
import { CarOfTheDayCardServer } from "./_components/CarOfTheDayCardServer";
import { getEnabledModes, isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { ROUNDS_PER_GAME } from "@/app/lib/constants";
import { getPackColor } from "@/app/lib/pack-colors-server";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";

export const metadata: Metadata = {
  title: "Autoguessr",
  description: "Can you identify the car?",
};

interface Props {
  searchParams: Promise<{ startError?: string; mode?: string }>;
}

export default async function Page({ searchParams }: Props) {
  const { startError, mode } = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const [enabledModes, hasCarOfTheDay, isBattleOn, packColor] = await Promise.all([
    getEnabledModes(),
    isFeatureEnabled(FEATURE_FLAG_KEY.CarOfTheDay),
    isFeatureEnabled(FEATURE_FLAG_KEY.CardBattle),
    getPackColor(today),
  ]);
  return (
    <HomeScreen
      startError={startError}
      initialMode={mode}
      enabledModes={enabledModes}
      isBattleOn={isBattleOn}
      packColor={packColor}
      cardCount={ROUNDS_PER_GAME}
      today={today}
      cotdSlot={hasCarOfTheDay ? <CarOfTheDayCardServer /> : null}
    />
  );
}
