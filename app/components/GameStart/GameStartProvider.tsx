"use client";
// Covers the page while a game starts, from the press of the button until the first car is ready.
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ModeId } from "@/app/lib/constants";
import type { PackColor } from "@/app/lib/pack-colors";
import { ENGINE_TIMING, EngineStart } from "./EngineStart";
import { PACK_TIMING, PackStart } from "./PackStart";

/** How long a slow game may hide behind the start screen before the page's own loading screen shows. */
const LONGEST_COVER_MS = 10_000;

export interface PackOnScreen {
  color: PackColor;
  cardCount: number;
  /** The day as YYYY-MM-DD. */
  date: string;
  /** The middle and width of the pack the player pressed, if there was one. */
  from: { x: number; y: number; width: number } | null;
}

interface Start {
  mode: ModeId;
  /** The daily pack, which is carried into the game in place of the usual start. */
  pack?: PackOnScreen;
}

export type StartPhase = "loading" | "ready" | "clearing";

interface GameStart {
  /** Resolves once the page is covered, which is when to leave it. */
  begin: (start: Start) => Promise<void>;
  /** Call when the first car can be shown. Resolves when the game should appear. */
  finish: () => Promise<void>;
  /** Uncovers the page at once, for a game that can't start or needs the player's attention. */
  cancel: () => void;
  isCovering: boolean;
}

const GameStartContext = createContext<GameStart>({
  begin: () => Promise.resolve(),
  finish: () => Promise.resolve(),
  cancel: () => {},
  isCovering: false,
});

export function useGameStart(): GameStart {
  return use(GameStartContext);
}

export function GameStartProvider({ children }: { children: React.ReactNode }) {
  const [start, setStart] = useState<Start | null>(null);
  const [phase, setPhase] = useState<StartPhase>("loading");
  const runRef = useRef<{ startedAt: number; hasPack: boolean } | null>(null);

  const begin = useCallback((next: Start) => {
    runRef.current = { startedAt: Date.now(), hasPack: next.pack !== undefined };
    setPhase("loading");
    setStart(next);
    return wait((next.pack ? PACK_TIMING : ENGINE_TIMING).coverMs);
  }, []);

  const cancel = useCallback(() => {
    runRef.current = null;
    setStart(null);
  }, []);

  const finish = useCallback(async () => {
    const run = runRef.current;
    if (!run) return;
    const { shortestMs, readyMs, clearMs } = run.hasPack ? PACK_TIMING : ENGINE_TIMING;
    const isCurrent = () => runRef.current === run;

    await wait(Math.max(0, shortestMs - (Date.now() - run.startedAt)));
    if (!isCurrent()) return;
    setPhase("ready");
    await wait(readyMs);
    if (!isCurrent()) return;
    setPhase("clearing");
    wait(clearMs).then(() => { if (isCurrent()) cancel(); });
  }, [cancel]);

  useEffect(() => {
    if (!start) return;
    const timeout = setTimeout(cancel, LONGEST_COVER_MS);
    window.addEventListener("popstate", cancel);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("popstate", cancel);
    };
  }, [start, cancel]);

  const isCovering = start !== null;
  const value = useMemo(() => ({ begin, finish, cancel, isCovering }), [begin, finish, cancel, isCovering]);

  return (
    <GameStartContext value={value}>
      {children}
      {start?.pack && <PackStart pack={start.pack} phase={phase} />}
      {start && !start.pack && <EngineStart mode={start.mode} phase={phase} />}
    </GameStartContext>
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
