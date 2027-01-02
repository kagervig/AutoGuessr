"use client";
// The Daily Challenge starting: the pack from the homepage moves to where the game will open it.
import { motion, useReducedMotion } from "framer-motion";
import { PackFront } from "@/app/_components/DailyPack/PackFront";
import { getTableLayout } from "@/app/_components/DailyPack/layout";
import { ENTRANCE_MS } from "@/app/_components/DailyPack/SealedPack";
import { GameMode } from "@/app/lib/constants";
import { getModeLabel } from "@/app/lib/modes";
import { getFoilStyle } from "@/app/lib/pack-colors";
import type { PackOnScreen, StartPhase } from "./GameStartProvider";
import styles from "./GameStart.module.css";

const FADE_MS = 160;
// NOTE: these match the header and smallest height of the game's table in DailyPack.module.css.
const HEADER_HEIGHT = 48;
const MIN_TABLE_HEIGHT = 560;

// The game's own pack settles in underneath before this one fades, so the player only ever sees one.
export const PACK_TIMING = { coverMs: 300, shortestMs: 800, readyMs: 0, clearMs: ENTRANCE_MS + FADE_MS };

interface Props {
  pack: PackOnScreen;
  phase: StartPhase;
}

export function PackStart({ pack, phase }: Props) {
  const isCalm = useReducedMotion() ?? false;
  const height = Math.max(MIN_TABLE_HEIGHT, window.innerHeight) - HEADER_HEIGHT;
  const { wrapper } = getTableLayout(window.innerWidth, height, pack.cardCount);
  const middle = { x: window.innerWidth / 2, y: HEADER_HEIGHT + height / 2 + wrapper.y };
  const { from } = pack;
  const isClearing = phase === "clearing";

  const entrance = from && !isCalm
    ? { x: from.x - middle.x, y: from.y - middle.y, scale: from.width / wrapper.width, rotate: -5 }
    : { opacity: 0 };

  return (
    <motion.div
      className={styles.cover}
      initial={{ opacity: 1 }}
      animate={{ opacity: isClearing ? 0 : 1 }}
      transition={{ duration: FADE_MS / 1000, delay: isClearing ? ENTRANCE_MS / 1000 : 0 }}
    >
      <motion.div
        className={styles.table}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: PACK_TIMING.coverMs / 1000 }}
      />
      <motion.div
        className={styles.pack}
        style={{
          ...getFoilStyle(pack.color),
          "--wrapper-width": `${wrapper.width}px`,
          left: middle.x - wrapper.width / 2,
          top: middle.y - wrapper.height / 2,
          width: wrapper.width,
          height: wrapper.height,
        } as React.CSSProperties}
        initial={entrance}
        animate={{ x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", duration: 0.75, bounce: 0.2 }}
      >
        <PackFront cardCount={pack.cardCount} date={pack.date} />
      </motion.div>
      <p role="status" className="sr-only">{getModeLabel(GameMode.Daily)}. Getting your pack.</p>
    </motion.div>
  );
}
