"use client";
// Results panel for survival mode — shows final score, rounds reached, and leaderboard rank.
import { Trophy } from "lucide-react";

interface Props {
  score: number;
  survivalStreak: number | null;
  survivalRank: { rank: number; total: number } | null;
  personalBest: number | null;
}

export function SurvivalScorePanel({ score, survivalStreak, survivalRank, personalBest }: Props) {
  return (
    <div className="border-t border-white/10 py-8 px-6">
      <div className="flex flex-col sm:flex-row items-center justify-center gap-10">
        {/* Score */}
        <div className="text-center">
          <p className="text-xs font-mono text-muted-foreground tracking-widest uppercase mb-2">
            Final Score
          </p>
          <p className="text-5xl font-black tabular-nums text-white">
            {score.toLocaleString()}
          </p>
          {personalBest !== null && personalBest <= score && score > 0 && (
            <p className="text-xs text-green-400 font-bold tracking-widest uppercase mt-1">
              New PB!
            </p>
          )}
          {personalBest !== null && personalBest > score && (
            <p className="text-xs text-muted-foreground mt-1">
              PB: {personalBest.toLocaleString()}
            </p>
          )}
        </div>

        {/* Rounds */}
        {survivalStreak !== null && (
          <div className="text-center">
            <p className="text-xs font-mono text-muted-foreground tracking-widest uppercase mb-2">
              Rounds
            </p>
            <p className="text-5xl font-black tabular-nums text-primary">
              {survivalStreak}
            </p>
          </div>
        )}

        {/* Rank */}
        {survivalRank !== null && (
          <div className="text-center">
            <p className="text-xs font-mono text-muted-foreground tracking-widest uppercase mb-2">
              Rank
            </p>
            <div className="flex items-center gap-2 justify-center">
              <Trophy className="w-5 h-5 text-yellow-400" />
              <p className="text-5xl font-black tabular-nums text-white">
                #{survivalRank.rank}
              </p>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              of {survivalRank.total.toLocaleString()}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
