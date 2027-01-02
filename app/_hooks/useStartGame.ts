"use client";
// Covers the page with the start of a game, then goes to it.
import { useRouter } from "next/navigation";
import { useGameStart, type PackOnScreen } from "@/app/components/GameStart/GameStartProvider";
import { GameMode } from "@/app/lib/constants";
import type { ModeId } from "@/app/lib/constants";
import type { PackColor } from "@/app/lib/pack-colors";

/** The daily pack on offer. */
export interface DailyPack {
  color: PackColor;
  cardCount: number;
  /** The day in UTC, as YYYY-MM-DD. */
  date: string;
}

export function useStartGame() {
  const router = useRouter();
  const { begin, isCovering } = useGameStart();

  async function startGame(mode: ModeId) {
    if (isCovering) return;
    await begin({ mode });
    openGame(mode);
  }

  /** Carries the pack the player pressed into the game. */
  async function startDaily(pack: DailyPack, element: HTMLElement | null) {
    if (isCovering) return;
    await begin({ mode: GameMode.Daily, pack: { ...pack, from: measurePack(element) } });
    openGame(GameMode.Daily);
  }

  function openGame(mode: ModeId) {
    router.push(`/game?${new URLSearchParams({ mode })}`);
  }

  return { startGame, startDaily, openGame };
}

function measurePack(pack: HTMLElement | null): PackOnScreen["from"] {
  if (!pack) return null;
  const box = pack.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: pack.offsetWidth };
}
