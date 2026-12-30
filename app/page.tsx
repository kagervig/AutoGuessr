import type { Metadata } from "next";
import HomeScreen from "./_components/HomeScreen";
import { CarOfTheDayCardServer } from "./_components/CarOfTheDayCardServer";
import { getEnabledModes, isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";

export const metadata: Metadata = {
  title: "Autoguessr",
  description: "Can you identify the car?",
};

interface Props {
  searchParams: Promise<{ filterError?: string; mode?: string; filter?: string }>;
}

export default async function Page({ searchParams }: Props) {
  const { filterError, mode, filter } = await searchParams;
  const [enabledModes, hasCarOfTheDay] = await Promise.all([
    getEnabledModes(),
    isFeatureEnabled(FEATURE_FLAG_KEY.CarOfTheDay),
  ]);
  return (
    <HomeScreen
      initialFilterError={filterError}
      initialMode={mode}
      initialFilter={filter}
      enabledModes={enabledModes}
      cotdSlot={hasCarOfTheDay ? <CarOfTheDayCardServer /> : null}
    />
  );
}
