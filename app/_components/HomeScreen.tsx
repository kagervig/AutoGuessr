"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowDownUp,
  CalendarDays,
  ShieldCheck,
  Keyboard,
  EyeOff,
  Timer,
  Power,
} from "lucide-react";
import { MODES, GameMode } from "@/app/lib/constants";
import type { ModeId } from "@/app/lib/constants";
import { Navbar } from "@/app/components/layout/Navbar";
import { ModeCard } from "@/app/components/ui/ModeCard";
import { cn } from "@/app/lib/utils";
import { useDailyHistory } from "../_hooks/useDailyHistory";

const MODE_ICONS: Record<GameMode, React.ReactNode> = {
  [GameMode.Daily]: <CalendarDays className="w-6 h-6" />,
  [GameMode.Easy]: <ShieldCheck className="w-6 h-6" />,
  [GameMode.Standard]: <Keyboard className="w-6 h-6" />,
  [GameMode.Hardcore]: <EyeOff className="w-6 h-6" />,
  [GameMode.TimeAttack]: <Timer className="w-6 h-6" />,
  [GameMode.HigherLower]: <ArrowDownUp className="w-6 h-6" />,
};

interface Props {
  // Set when a game couldn't start.
  startError?: string;
  initialMode?: string;
  cotdSlot?: React.ReactNode;
  enabledModes: ModeId[];
}

export default function HomeScreen({ startError, initialMode, cotdSlot, enabledModes }: Props) {
  const visibleModes = MODES.filter((m) => enabledModes.includes(m.id));
  const router = useRouter();
  const { getGameIdForDate } = useDailyHistory();

  const [selectedMode, setSelectedMode] = useState<ModeId | null>(
    () => visibleModes.find((m) => m.id === initialMode)?.id ?? null,
  );
  const canStart = selectedMode !== null;

  const todayStr = new Date().toISOString().slice(0, 10);
  const isDailyFinished = selectedMode === GameMode.Daily && getGameIdForDate(todayStr) !== null;

  function handleStart() {
    if (!canStart) return;

    const params = new URLSearchParams({ mode: selectedMode });

    router.push(`/game?${params.toString()}`);
  }

  const errorMessage = startError && (
    <p role="alert" className="rounded-xl border border-red-800 bg-red-900/20 px-6 py-4 mb-6 text-sm text-red-400">
      {startError}
    </p>
  );

  return (
    <div className="min-h-screen bg-background text-foreground bg-noise relative">
      <Navbar />

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-b from-background via-background/80 to-background" />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-transparent to-background" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <h1 className="text-5xl sm:text-7xl lg:text-9xl font-display font-black tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-b from-white to-white/40 mb-6 drop-shadow-2xl">
              AUTOGUESSR
            </h1>
            <p className="text-lg sm:text-2xl text-primary font-bold tracking-widest uppercase">
              Identify. Compete. Dominate.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Main Configuration Form */}
      <section className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-20">

        {/* Car of the Day */}
        {cotdSlot && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            {cotdSlot}
            <p className="mt-3 text-center">
              <Link href="/car-of-the-day/archive" className="text-xs text-muted-foreground hover:text-white transition-colors tracking-wider">
                See past cars of the day
              </Link>
            </p>
          </motion.div>
        )}

        {/* Mode Selection */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <div className="flex items-center gap-4 mb-8">
            <h2 className="text-2xl font-display font-black tracking-widest text-white uppercase">
              Select Mode
            </h2>
            <div className="flex-1 h-px bg-gradient-to-r from-white/20 to-transparent" />
          </div>

          <div className="space-y-4 lg:space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-6">
              {visibleModes.map((mode) => (
                <ModeCard
                  key={mode.id}
                  id={mode.id}
                  title={mode.label}
                  description={mode.description}
                  icon={MODE_ICONS[mode.id]}
                  selected={selectedMode === mode.id}
                  onClick={() => setSelectedMode(mode.id)}
                />
              ))}
            </div>
          </div>
        </motion.div>

        {errorMessage}

        {/* Legal links */}
        <div className="flex items-center justify-center gap-6 pt-4 pb-2">
          <a
            href="/terms"
            className="text-xs text-muted-foreground hover:text-white transition-colors tracking-wider"
          >
            Terms of Service
          </a>
          <span className="text-white/10">|</span>
          <a
            href="/privacy"
            className="text-xs text-muted-foreground hover:text-white transition-colors tracking-wider"
          >
            Privacy Policy
          </a>
        </div>

        {/* Bottom padding for sticky CTA */}
        <div className="h-32" />
      </section>

      {/* Sticky Bottom CTA */}
      <AnimatePresence>
      {selectedMode && <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="fixed bottom-0 inset-x-0 z-50 pt-6 px-6 glass-panel border-t border-white/10 flex flex-col items-center gap-3" style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}>
        <button
          onClick={handleStart}
          disabled={!canStart}
          className={cn(
            "group relative px-12 py-5 rounded-full font-display font-black text-xl tracking-widest uppercase transition-all duration-500 overflow-hidden flex items-center gap-3",
            canStart
              ? "bg-primary-strong text-white shadow-[0_0_40px_rgba(220,38,38,0.4)] hover:shadow-[0_0_60px_rgba(220,38,38,0.6)] hover:scale-105 active:scale-95"
              : "bg-white/5 text-white/50 cursor-not-allowed border border-white/10"
          )}
        >
          {canStart && (
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
          )}
          <Power className={cn("w-6 h-6", canStart && "animate-pulse")} />
          <span>{isDailyFinished ? "View Results" : "Start Engine"}</span>
        </button>
      </motion.div>}
      </AnimatePresence>
    </div>
  );
}
