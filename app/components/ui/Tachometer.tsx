"use client";

import { useEffect } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { CX, CY, GaugeDial, GaugeTicks, START_ANGLE, SWEEP, TRACK_R, describeArc } from "./Gauge";

interface TachometerProps {
  score: number;
  maxScore: number;
  size?: number;
  instanceId?: string;
  variant?: "game" | "results";
}

export function Tachometer({ score, maxScore, size = 260, instanceId = "default", variant = "game" }: TachometerProps) {
  const id = instanceId;
  const isGame = variant === "game";
  const pct = maxScore > 0 ? Math.min(score / maxScore, 1) : 0;
  const needleAngle = START_ANGLE + pct * SWEEP;

  const springAngle = useSpring(START_ANGLE, { stiffness: 60, damping: 18 });

  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) springAngle.jump(needleAngle);
    else springAngle.set(needleAngle);
  }, [needleAngle, prefersReducedMotion, springAngle]);

  const toRad = (a: number) => ((a - 90) * Math.PI) / 180;
  const needleX1 = useTransform(springAngle, (a) => CX + 8 * Math.cos(toRad(a)));
  const needleY1 = useTransform(springAngle, (a) => CY + 8 * Math.sin(toRad(a)));
  const needleX2 = useTransform(springAngle, (a) => CX + 65 * Math.cos(toRad(a)));
  const needleY2 = useTransform(springAngle, (a) => CY + 65 * Math.sin(toRad(a)));
  const needleTailX = useTransform(springAngle, (a) => CX - 14 * Math.cos(toRad(a)));
  const needleTailY = useTransform(springAngle, (a) => CY - 14 * Math.sin(toRad(a)));
  const tipCx = useTransform(springAngle, (a) => CX + TRACK_R * Math.cos(toRad(a)));
  const tipCy = useTransform(springAngle, (a) => CY + TRACK_R * Math.sin(toRad(a)));

  return (
    <div style={{ width: size, maxWidth: "100%", aspectRatio: "1" }} className="relative select-none">
      <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">
        <defs>
          <filter id={`glow-${id}`} filterUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id={`arcGradient-${id}`} gradientUnits="userSpaceOnUse" x1="20" y1="100" x2="180" y2="100">
            <stop offset="0%" stopColor="#22c55e" />
            <stop offset="45%" stopColor="#eab308" />
            <stop offset="80%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
        </defs>

        <GaugeDial id={id} />

        {/* Coloured arc filled to score */}
        {pct > 0 && (
          <path
            d={describeArc(CX, CY, TRACK_R, START_ANGLE, START_ANGLE + pct * SWEEP)}
            fill="none"
            stroke={`url(#arcGradient-${id})`}
            strokeWidth="10"
            strokeLinecap="round"
            filter={`url(#glow-${id})`}
          />
        )}

        {/* Arc tip indicator — moves to end of coloured arc */}
        {pct > 0 && (
          <>
            <motion.circle cx={tipCx} cy={tipCy} r="6" fill="white" opacity="0.9" filter={`url(#glow-${id})`} />
            <motion.circle cx={tipCx} cy={tipCy} r="3" fill="white" />
          </>
        )}

        <GaugeTicks showLabels />

        {/* Needle */}
        <motion.line x1={needleX1} y1={needleY1} x2={needleX2} y2={needleY2} stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
        <motion.line x1={needleTailX} y1={needleTailY} x2={needleX1} y2={needleY1} stroke="#555" strokeWidth="1.5" strokeLinecap="round" />

        {/* Center cap */}
        <circle cx={CX} cy={CY} r="8" fill="#111" stroke="#444" strokeWidth="1" />
        <circle cx={CX} cy={CY} r="4" fill="#ef4444" />
        <circle cx={CX} cy={CY} r="2" fill="#ff6b6b" />

        {/* Score label */}
        {isGame && (
          <>
            <text x={CX} y={CY + 26} textAnchor="middle" fontSize="14" fill="white" fontFamily="'Outfit', sans-serif" fontWeight="900" letterSpacing="-0.5">
              {score.toLocaleString()}
            </text>
            <text x={CX} y={CY + 38} textAnchor="middle" fontSize="8" fill="#aaa" fontFamily="monospace" letterSpacing="2">
              POINTS
            </text>
          </>
        )}
        <text x={CX} y={CY - 28} textAnchor="middle" fontSize="7.5" fill="#aaa" fontFamily="'Outfit', sans-serif" letterSpacing="3" fontWeight="700">
          AUTOGUESSR
        </text>
      </svg>
    </div>
  );
}
