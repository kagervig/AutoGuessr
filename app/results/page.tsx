import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import ResultsScreen from "@/app/_components/ResultsScreen";
import { prisma } from "@/app/lib/prisma";
import { maxGameScore } from "@/app/lib/game";
import { getModeLabel } from "@/app/lib/modes";
import { isFeatureEnabled } from "@/app/lib/feature-flags-server";
import { FEATURE_FLAG_KEY } from "@/app/lib/feature-flags";
import { ROUNDS_PER_GAME } from "@/app/lib/constants";
import { getPackColor } from "@/app/lib/pack-colors-server";

interface SearchParams {
  gameId?: string;
  mode?: string;
  username?: string;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const { gameId, mode } = await searchParams;

  if (!gameId) return { title: "Autoguessr — Results" };

  const session = await prisma.gameSession.findUnique({
    where: { id: gameId },
    select: { finalScore: true, mode: true, _count: { select: { rounds: true } } },
  });

  if (!session) return { title: "Autoguessr — Results" };

  const score = session.finalScore ?? 0;
  const maxScore = maxGameScore(session.mode, session._count.rounds);
  const percentage = maxScore > 0 ? Math.round(Math.min(score / maxScore, 1) * 100) : 0;
  const modeLabel = getModeLabel(session.mode);

  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const protocol = host.startsWith("localhost") ? "http" : "https";
  const baseUrl = `${protocol}://${host}`;

  const ogParams = new URLSearchParams({
    score: String(score),
    percentage: String(percentage),
    mode: modeLabel,
  });

  const ogImageUrl = `${baseUrl}/api/og?${ogParams.toString()}`;
  const title = `Can you beat my score? I got ${percentage}%`;

  return {
    title,
    openGraph: {
      title,
      url: `${baseUrl}/results?gameId=${gameId}&mode=${mode}`,
      siteName: "Autoguessr",
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      images: [ogImageUrl],
    },
    metadataBase: new URL(baseUrl),
  };
}

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { gameId, mode, username } = await searchParams;
  if (!gameId || !mode) redirect("/");

  const cookieStore = await cookies();
  const hasToken = cookieStore.has(`st_${gameId}`);
  const today = new Date().toISOString().slice(0, 10);
  const [showReportFlag, isDailyOn, packColor] = await Promise.all([
    isFeatureEnabled(FEATURE_FLAG_KEY.ImageReporting),
    isFeatureEnabled(FEATURE_FLAG_KEY.DailyChallenge),
    getPackColor(today),
  ]);

  return (
    <ResultsScreen
      gameId={gameId}
      hasToken={hasToken}
      mode={mode}
      username={username ?? ""}
      showReportFlag={showReportFlag}
      dailyPack={isDailyOn ? { color: packColor, cardCount: ROUNDS_PER_GAME, date: today } : null}
    />
  );
}
