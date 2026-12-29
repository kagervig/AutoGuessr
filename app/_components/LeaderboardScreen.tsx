"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Trophy } from "lucide-react";
import type { AvatarId } from "@/app/lib/avatars";
import { MODES, type ModeId } from "@/app/lib/constants";
import { LEADERBOARD_MODES } from "@/app/lib/modes";
import { cn } from "@/app/lib/utils";
import { AvatarIcon } from "./Profile/AvatarIcon";

const PERIODS = [
  { id: "day", label: "Today" },
  { id: "week", label: "This Week" },
  { id: "alltime", label: "All Time" },
] as const;
type PeriodId = (typeof PERIODS)[number]["id"];

const MODE_OPTIONS = MODES.filter((m) => LEADERBOARD_MODES.includes(m.id));

const RANK_COLORS: Record<number, string> = {
  1: "text-yellow-400",
  2: "text-zinc-300",
  3: "text-amber-700",
};

interface LeaderboardEntry {
  rank: number;
  initials: string;
  player: { username: string; level: number; avatarId: AvatarId } | null;
  score: number;
  mode: string;
  date: string;
}

interface Props {
  initialMode?: string;
  enabledModes: ModeId[];
}

export default function LeaderboardScreen({ initialMode, enabledModes }: Props) {
  const router = useRouter();
  const [period, setPeriod] = useState<PeriodId>("alltime");
  const [mode, setMode] = useState<string>(MODE_OPTIONS.find((m) => m.id === initialMode)?.id ?? "");
  const [leaderboardData, setLeaderboardData] = useState<{
    period: PeriodId;
    mode: string;
    entries: LeaderboardEntry[];
    error: string | null;
  } | null>(null);
  // Derived: loading whenever the fetched data doesn't match current filters
  const loading = leaderboardData?.period !== period || leaderboardData?.mode !== mode;
  const error = loading ? null : leaderboardData?.error ?? null;
  const entries = loading ? [] : leaderboardData?.entries ?? [];

  useEffect(() => {
    const params = new URLSearchParams({ period });
    if (mode) params.set("mode", mode);
    fetch(`/api/leaderboard?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!Array.isArray(data)) throw new Error("Unexpected response");
        setLeaderboardData({ period, mode, entries: data, error: null });
      })
      .catch(() => setLeaderboardData({ period, mode, entries: [], error: "Failed to load leaderboard." }));
  }, [period, mode]);

  const modeLabel = MODE_OPTIONS.find((m) => m.id === mode)?.label;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="sticky top-0 z-40 glass-panel border-b border-white/10">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <button
            onClick={() => router.push("/")}
            className="flex items-center gap-2 text-muted-foreground hover:text-white transition-colors text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Home
          </button>
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-primary" />
            <span className="font-display font-black tracking-widest uppercase text-sm">
              {modeLabel ? `${modeLabel} · Leaderboard` : "Leaderboard"}
            </span>
          </div>
          <div className="w-20" />
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">

        {/* Period tabs */}
        <div className="flex glass-panel rounded-xl p-1 border border-white/10">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              aria-pressed={period === p.id}
              className={cn(
                "flex-1 rounded-lg py-2 text-sm font-bold tracking-wider uppercase transition-colors",
                period === p.id
                  ? "bg-primary-strong text-white"
                  : "text-muted-foreground hover:text-white"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Mode filter */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setMode("")}
            aria-pressed={mode === ""}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              mode === ""
                ? "border-primary bg-primary/10 text-primary"
                : "border-white/10 text-muted-foreground hover:border-white/20 hover:text-white"
            )}
          >
            All modes
          </button>
          {MODE_OPTIONS.filter((m) => enabledModes.includes(m.id)).map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              aria-pressed={mode === m.id}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                mode === m.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-white/10 text-muted-foreground hover:border-white/20 hover:text-white"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>

        {loading && (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        )}

        {error && <p role="alert" className="text-center text-red-400">{error}</p>}

        {!loading && !error && entries.length === 0 && (
          <p className="text-center text-muted-foreground py-12">
            No scores yet. Be the first!
          </p>
        )}

        {!loading && !error && entries.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-2"
          >
            {entries.map((entry) => {
              const rankColor = RANK_COLORS[entry.rank] ?? "text-muted-foreground";
              const entryMode = MODE_OPTIONS.find((m) => m.id === entry.mode);

              return (
                <div
                  key={`${entry.rank}-${entry.initials}-${entry.date}`}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                >
                  <span className={cn("w-6 shrink-0 text-center text-sm font-black", rankColor)}>
                    {entry.rank}
                  </span>
                  {entry.player && <div className="size-8 shrink-0"><AvatarIcon id={entry.player.avatarId} /></div>}
                  {/* Initials — prominent, monospace arcade style */}
                  {!entry.player && (
                    <span className="w-14 shrink-0 font-mono text-xl font-black tracking-widest text-white">
                      {entry.initials}
                    </span>
                  )}
                  <div className="flex-1 min-w-0">
                    {entry.player && <p className="text-lg leading-tight font-black text-white truncate">{entry.player.username}</p>}
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      {entry.player && <span className="text-sm font-bold text-gold">Level {entry.player.level}</span>}
                      {!mode && entryMode && (
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">{entryMode.label}</span>
                      )}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-white tabular-nums">
                      {entry.score.toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </div>
    </div>
  );
}
