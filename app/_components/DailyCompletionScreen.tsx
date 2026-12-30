"use client";
// Final score and standing for a finished Daily Challenge.
import Link from "next/link";
import { motion } from "framer-motion";
import { Trophy } from "lucide-react";

export interface DailyResult {
  totalScore: number;
  rank: number;
  totalPlayers: number;
  topPercent: number;
}

// Post-game screen shown when all rounds are finished, displaying total score, leaderboard rank, player count, and top percentile.
export function DailyCompletionScreen({ totalScore, rank, totalPlayers, topPercent }: DailyResult) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4">
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="text-center max-w-sm w-full glass-panel rounded-3xl p-8 border border-white/10"
      >
        <Trophy className="w-16 h-16 text-yellow-400 mx-auto mb-4" />
        <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase mb-2">Daily Challenge Complete</p>
        <p className="text-5xl font-black text-white mb-6">{totalScore.toLocaleString()}</p>

        <div className="grid grid-cols-3 gap-3 mb-8">
          <div className="bg-white/5 rounded-2xl p-3">
            <p className="text-2xl font-black text-primary">#{rank}</p>
            <p className="text-[10px] font-bold tracking-widest text-white/50 uppercase mt-1">Rank</p>
          </div>
          <div className="bg-white/5 rounded-2xl p-3">
            <p className="text-2xl font-black text-white">{totalPlayers}</p>
            <p className="text-[10px] font-bold tracking-widest text-white/50 uppercase mt-1">Players</p>
          </div>
          <div className="bg-white/5 rounded-2xl p-3">
            <p className="text-2xl font-black text-green-400">
              {topPercent}
              <span className="text-sm">%</span>
            </p>
            <p className="text-[10px] font-bold tracking-widest text-white/50 uppercase mt-1">Top</p>
          </div>
        </div>

        <Link
          href="/"
          className="w-full inline-flex items-center justify-center gap-2 bg-white text-black font-black tracking-widest uppercase px-8 py-3 rounded-full hover:bg-primary-strong hover:text-white transition-all duration-200"
        >
          Back to Home
        </Link>
      </motion.div>
    </main>
  );
}
