"use client";
// A game starting: the mode's colour sweeps across, its name lands, and a rev gauge climbs until the first car is ready.
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { CX, CY, GaugeDial, GaugeTicks, START_ANGLE, SWEEP, TRACK_R, describeArc } from "@/app/components/ui/Gauge";
import type { GameMode } from "@/app/lib/constants";
import { getModeArt, getModeStyle } from "@/app/lib/mode-theme";
import { getModeLabel, getModeRules } from "@/app/lib/modes";
import type { StartPhase } from "./GameStartProvider";
import styles from "./GameStart.module.css";

export const ENGINE_TIMING = { coverMs: 500, shortestMs: 1500, readyMs: 320, clearMs: 520 };

const SWEEP_EASING = [0.6, 0, 0.2, 1] as const;
const RED_ZONE = 0.82;
const IDLE_REVS = 0.04;
const LOADING_REVS = 0.74;
const LOADING_SECONDS = 2.4;

interface Props {
  mode: GameMode;
  phase: StartPhase;
}

export function EngineStart({ mode, phase }: Props) {
  const isCalm = useReducedMotion() ?? false;
  const isClearing = phase === "clearing";
  const sweep = isCalm
    ? { initial: { opacity: 0 }, animate: { opacity: isClearing ? 0 : 1 } }
    : { initial: { x: "-115%" }, animate: { x: isClearing ? "115%" : "0%" } };

  return (
    <div className={styles.cover} style={getModeStyle(mode)}>
      <div className={styles.slant}>
        <motion.div
          className={styles.flood}
          {...sweep}
          transition={{ duration: isCalm ? 0.2 : ENGINE_TIMING.coverMs / 1000, ease: SWEEP_EASING }}
        >
          <i className={styles.speedLines} />
          <i className={styles.edge} />
          <i className={styles.edge} />
        </motion.div>
      </div>

      <motion.div
        className={styles.lineup}
        initial={{ opacity: 0 }}
        animate={{ opacity: isClearing ? 0 : 1 }}
        transition={{ duration: 0.15, delay: isClearing ? 0 : 0.3 }}
      >
        <motion.div
          className={styles.art}
          initial={{ x: "90vw" }}
          animate={{ x: 0 }}
          transition={{ type: "spring", stiffness: 120, damping: 17, delay: 0.25 }}
        >
          <Image src={getModeArt(mode)} alt="" fill sizes="520px" priority />
        </motion.div>
        <div role="status">
          <motion.p
            className={styles.name}
            initial={{ scale: 2.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 24, delay: 0.45 }}
          >
            {getModeLabel(mode)}
          </motion.p>
          <p className={styles.rule}>{getModeRules(mode).slice(0, 2).join(". ")}.</p>
        </div>
        <RevGauge isRedlining={phase !== "loading"} />
      </motion.div>
    </div>
  );
}

function RevGauge({ isRedlining }: { isRedlining: boolean }) {
  return (
    <div className={styles.gauge} data-redlining={isRedlining} aria-hidden="true">
      <svg viewBox="0 0 200 200">
        <GaugeDial id="revs" />
        <path
          d={describeArc(CX, CY, TRACK_R, START_ANGLE + RED_ZONE * SWEEP, START_ANGLE + SWEEP)}
          fill="none"
          stroke="#ff2443"
          strokeWidth="10"
        />
        <GaugeTicks />
      </svg>
      <motion.svg
        viewBox="0 0 200 200"
        initial={{ rotate: toAngle(IDLE_REVS) }}
        animate={{ rotate: toAngle(isRedlining ? 1 : LOADING_REVS) }}
        transition={isRedlining
          ? { type: "spring", stiffness: 420, damping: 16 }
          : { duration: LOADING_SECONDS, delay: 0.5, ease: [0.1, 0.7, 0.3, 1] }}
      >
        <path d={`M ${CX - 5} ${CY + 14} L ${CX} ${CY - TRACK_R} L ${CX + 5} ${CY + 14} Z`} fill="#fff" />
        <circle cx={CX} cy={CY} r="11" fill="#ff2443" />
      </motion.svg>
    </div>
  );
}

function toAngle(revs: number): number {
  return START_ANGLE + revs * SWEEP;
}
