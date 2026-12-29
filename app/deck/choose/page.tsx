// Where a player chooses the cards to keep from their newest finished daily.
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ChooseCards } from "@/app/_components/Deck/ChooseCards";
import { ROUNDS_PER_GAME } from "@/app/lib/constants";
import { getPlayerId } from "@/app/lib/player";
import { findWaitingSessionId, getPickState } from "@/app/lib/player-cards";

export const metadata: Metadata = { title: "Choose your cards — Autoguessr" };

export default async function ChooseCardsPage() {
  const playerId = await getPlayerId(await cookies());
  const sessionId = playerId && (await findWaitingSessionId(playerId));
  const state = playerId && sessionId ? await getPickState(playerId, sessionId) : null;
  if (!state || state === "unfinished" || state.pickCount === 0) redirect("/deck");
  return <ChooseCards state={state} cardCount={ROUNDS_PER_GAME} />;
}
