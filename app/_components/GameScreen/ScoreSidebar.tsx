"use client";
// Sticky right-column panel: tachometer score gauge and mode description card.
import { Star } from "lucide-react";
import { HARDCORE_REVEAL } from "@/app/lib/mode-config";
import { Tachometer } from "@/app/components/ui/Tachometer";

const MODE_DESCRIPTIONS: Record<string, string> = {
  easy: "Pick the right car from 4 choices.",
  custom: "Type make and model. Filtered to your chosen collection.",
  standard: "Type make, model, and year.",
  hardcore: `Same as Standard, but the image gets clearer every ${HARDCORE_REVEAL.stepMs / 1000} seconds.`,
  time_attack: "One point per correct answer. Wrong answers cost nothing but time.",
  daily: "Pick the right car from 4 choices. One attempt per day.",
  higher_lower: "Pick the older car. One miss ends the game.",
  decade: "Type make, model, and year. Every car is from your decade.",
  practice: "No leaderboard pressure. Drill your knowledge.",
};

interface Props {
  mode: string;
  modeLabel: string;
  score: number;
  maxTotalScore: number;
  currentIndex: number;
  totalRounds: number;
  /** Shown in place of the round count and maximum, in games without a set length. */
  progress?: { label: string; value: number };
}

export function ScoreSidebar({ mode, modeLabel, score, maxTotalScore, currentIndex, totalRounds, progress }: Props) {
  return (
    <div className="flex flex-col items-center gap-5 lg:sticky lg:top-20">
      {/* Tachometer */}
      <div className="glass-panel rounded-3xl p-6 border border-white/10 w-full flex flex-col items-center">
        <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase mb-4">
          Score Gauge
        </p>
        <Tachometer score={score} maxScore={maxTotalScore} size={300} />
        <div className="mt-4 w-full space-y-2">
          <div className="flex justify-between text-xs font-mono text-muted-foreground">
            <span className="uppercase">{progress?.label ?? "Round"}</span>
            <span className="text-white font-bold">
              {progress?.value ?? `${currentIndex + 1} / ${totalRounds}`}
            </span>
          </div>
          <div className="flex justify-between text-xs font-mono text-muted-foreground">
            <span>TOTAL SCORE</span>
            <span className="text-white font-bold">{score.toLocaleString()}</span>
          </div>
          {!progress && (
            <div className="flex justify-between text-xs font-mono text-muted-foreground">
              <span>MAX POSSIBLE</span>
              <span className="text-white/60">{maxTotalScore.toLocaleString()}</span>
            </div>
          )}
        </div>
      </div>

      {/* Mode info chip */}
      <div className="glass-panel rounded-2xl p-4 border border-white/10 w-full">
        <div className="flex items-center gap-3 mb-2">
          <Star className="w-4 h-4 text-primary" />
          <span className="text-sm font-black tracking-widest uppercase">
            {modeLabel}
          </span>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {MODE_DESCRIPTIONS[mode] ?? ""}
        </p>
      </div>
    </div>
  );
}
