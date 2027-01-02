"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Flag } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/app/lib/utils";
import type { RoundData, GuessData } from "./types";
import { needsYear } from "@/app/lib/mode-config";

function RoundRow({ round, mode, returnTo, showReportFlag }: { round: RoundData; mode: string; returnTo: string; showReportFlag: boolean }) {
  const v = round.image.vehicle;
  const label = `${v.make} ${v.model}`;
  const comparison = round.comparisonImage?.vehicle;
  const g: GuessData | null = round.guess;
  const isCorrect = g?.isCorrect ?? false;
  const missed = !g || g.pointsEarned === 0;

  const scoreEl = (
    <div className="shrink-0 text-center sm:text-right">
      <p className={cn(
        "font-black leading-none",
        missed ? "text-orange-500" : "text-green-400",
        "text-2xl sm:text-4xl"
      )}>
        {g && g.pointsEarned > 0 ? `+${g.pointsEarned.toLocaleString()}` : "0"}
      </p>
      <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">
        {missed ? "Missed Round" : "Points Earned"}
      </p>
    </div>
  );

  const detailsEl = (
    <div className="flex-1 min-w-0">
      <p className="text-sm sm:text-base font-black text-white leading-tight truncate">{label}</p>

      {/* Badges */}
      <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 mt-1.5">
        <span className="text-xs border border-white/20 rounded px-1.5 py-0.5 font-mono uppercase text-muted-foreground">
          {v.countryOfOrigin}
        </span>
        {(needsYear(mode) || comparison) && (
          <span className="text-xs border border-white/20 rounded px-1.5 py-0.5 font-mono text-muted-foreground">
            {v.year}
          </span>
        )}
      </div>

      {comparison && (
        <p className="text-sm text-muted-foreground mt-2">
          Older than the {comparison.year} {comparison.make} {comparison.model}
        </p>
      )}

      {/* Score breakdown */}
      {g && g.pointsEarned > 0 && (
        <div className="flex justify-center sm:justify-start gap-4 mt-2">
          {g.makePoints > 0 && (
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Make</p>
              <p className="text-xs sm:text-sm font-bold text-white">+{g.makePoints}</p>
            </div>
          )}
          {g.modelPoints > 0 && (
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Model</p>
              <p className="text-xs sm:text-sm font-bold text-white">+{g.modelPoints}</p>
            </div>
          )}
          {g.yearBonus != null && g.yearBonus > 0 && (
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Year</p>
              <p className="text-xs sm:text-sm font-bold text-white">+{g.yearBonus}</p>
            </div>
          )}
          {g.timeBonus > 0 && (
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Speed</p>
              <p className="text-xs sm:text-sm font-bold text-white">+{g.timeBonus}</p>
            </div>
          )}
          {g.modeMultiplier > 1 && (
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Mult</p>
              <p className="text-xs sm:text-sm font-bold text-yellow-400">×{g.modeMultiplier.toFixed(1)}</p>
            </div>
          )}
          {g.proBonus > 0 && (
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Pro</p>
              <p className="text-xs sm:text-sm font-bold text-yellow-400">+{g.proBonus}</p>
            </div>
          )}
        </div>
      )}

      {/* Guessed vehicle — shown when any part of the guess was wrong */}
      {g && (g.guessedVehicle || g.rawInput) && (!isCorrect || (g.yearDelta != null && g.yearDelta > 0)) && (
        <p className="text-sm text-muted-foreground mt-2">
          Guessed:{" "}
          <span className="text-white/70">
            {g.guessedVehicle
              ? `${g.guessedVehicle.make} ${g.guessedVehicle.model}`
              : g.rawInput}
          </span>
        </p>
      )}
    </div>
  );

  const reportHref = `/report/${round.image.id}?returnTo=${encodeURIComponent(returnTo)}`;
  const flagLink = showReportFlag ? (
    <Link
      href={reportHref}
      title="Report a problem with this image"
      className="absolute bottom-1.5 right-1.5 w-6 h-6 flex items-center justify-center rounded bg-black/40 text-white/50 hover:text-orange-400 hover:bg-black/60 transition-colors"
    >
      <Flag className="w-4 h-4" />
    </Link>
  ) : null;

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 overflow-hidden">

      {/* Mobile: 2-row layout */}
      <div className="sm:hidden">
        <div className="flex">
          <div className="relative aspect-video w-1/2 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={round.imageUrl} alt={label} loading="lazy" className="w-full h-full object-cover" />
            {flagLink}
          </div>
          <div className="flex-1 flex items-center justify-center p-3">
            {scoreEl}
          </div>
        </div>
        <div className="px-3 pb-3 pt-2 border-t border-white/10 flex flex-col items-center text-center">
          {detailsEl}
        </div>
      </div>

      {/* Desktop: single row */}
      <div className="hidden sm:flex items-center">
        <div className="relative aspect-video w-1/4 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={round.imageUrl} alt={label} loading="lazy" className="w-full h-full object-cover" />
          {flagLink}
        </div>
        <div className="flex flex-1 items-center justify-between gap-2 px-5 py-3 min-w-0">
          {detailsEl}
          {scoreEl}
        </div>
      </div>

    </div>
  );
}

interface Props {
  rounds: RoundData[];
  mode: string;
  returnTo?: string;
  showReportFlag?: boolean;
}

export function RoundBreakdown({ rounds, mode, returnTo = "", showReportFlag = false }: Props) {
  const [open, setOpen] = useState(true);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.3 }}
      className="glass-panel rounded-2xl border border-white/10 overflow-hidden"
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 text-white font-bold hover:bg-white/5 transition-colors"
      >
        <span>Round Breakdown</span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>

      {open && (
        <div className="border-t border-white/10 p-4 space-y-3">
          {rounds.map((round) => (
            <RoundRow key={round.sequenceNumber} round={round} mode={mode} returnTo={returnTo} showReportFlag={showReportFlag} />
          ))}
        </div>
      )}
    </motion.div>
  );
}
