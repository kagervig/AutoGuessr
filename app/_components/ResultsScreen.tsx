"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Flag, RotateCcw, ArrowLeft, Trophy, CheckCircle, Share2 } from "lucide-react";
import { ErrorScreen } from "@/app/components/ui/ErrorScreen";
import { LoadingScreen } from "@/app/components/ui/LoadingScreen";
import { ScoringNudge } from "@/app/components/ui/ScoringNudge";
import type { DailyPack } from "@/app/_hooks/useStartGame";
import { calcGrade } from "@/app/lib/grade";
import { LEADERBOARD_MODES, getModeLabel } from "@/app/lib/modes";
import { DailyPrompt } from "./Deck/DailyPrompt";
import { InitialsEntry } from "./results/InitialsEntry";
import { ScorePanel } from "./results/ScorePanel";
import { RoundBreakdown } from "./results/RoundBreakdown";
import type { SessionData } from "./results/types";

interface Props {
  gameId: string;
  hasToken: boolean;
  mode: string;
  username: string;
  showReportFlag?: boolean;
  /** Today's daily pack. Null when the daily is off. */
  dailyPack?: DailyPack | null;
}

export default function ResultsScreen({ gameId, hasToken, mode, username, showReportFlag = false, dailyPack = null }: Props) {
  const router = useRouter();
  const [session, setSession] = useState<SessionData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [initialsSubmitted, setInitialsSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/session?gameId=${gameId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setSession(data);
      })
      .catch(() => setError("Failed to load results."));
  }, [gameId]);

  if (error) return <ErrorScreen message={error} />;
  if (!session) return <LoadingScreen label="Loading results" />;

  const score = session.finalScore ?? 0;
  const approxMax = session.maxScore;
  const { grade, color: gradeColor } = calcGrade(approxMax > 0 ? score / approxMax : 0);
  const modeLabel = getModeLabel(mode);
  const showLeaderboard = LEADERBOARD_MODES.some((m) => m === mode) && score > 0;

  function handleReplay() {
    const params = new URLSearchParams({ mode, ...(username ? { username } : {}) });
    router.push(`/game?${params.toString()}`);
  }

  async function handleShare() {
    const url = window.location.href;
    const text = `I scored ${score.toLocaleString()} pts (Grade ${grade}) on Autoguessr — can you beat it?`;
    setShareError(null);
    try {
      if (navigator.share) {
        await navigator.share({ title: "Autoguessr", text, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      const isCancelled = err instanceof DOMException && err.name === "AbortError";
      if (!isCancelled) setShareError("Couldn't share. Copy the link from your address bar instead.");
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 space-y-4">

        {/* Main card */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-3xl border border-white/10 overflow-hidden"
        >
          {/* Card header */}
          <div className="flex items-center justify-center gap-4 px-6 pt-4 pb-4">
            <div className="rounded-2xl bg-primary/20 p-4 shrink-0">
              <Flag className="w-10 h-10 text-primary" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-widest uppercase leading-tight">Race Over</h1>
              <p className="text-base sm:text-lg font-bold tracking-widest uppercase text-muted-foreground">{modeLabel} Mode</p>
            </div>
          </div>

          <ScorePanel
            score={score}
            grade={grade}
            gradeColor={gradeColor}
            approxMax={approxMax}
          />

          {/* Initials entry or confirmation */}
          {showLeaderboard && hasToken && !initialsSubmitted && (
            <InitialsEntry
              gameId={gameId}
              onSubmitted={() => setInitialsSubmitted(true)}
            />
          )}

          {showLeaderboard && initialsSubmitted && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="px-6 py-5 border-t border-white/10 space-y-2 flex flex-col items-center text-center"
            >
              <div className="flex items-center gap-2 text-green-400 text-base sm:text-xl font-bold tracking-wider uppercase">
                <CheckCircle className="w-5 h-5" />
                Score saved to leaderboard
              </div>
              <button
                onClick={() => router.push(`/leaderboard?mode=${mode}`)}
                className="flex items-center gap-2 text-base text-muted-foreground hover:text-white transition-colors underline underline-offset-2"
              >
                <Trophy className="w-4 h-4" /> View leaderboard
              </button>
            </motion.div>
          )}

          {/* Action buttons */}
          <div className="flex gap-1.5 px-3 sm:px-6 py-5 border-t border-white/10">
            <button
              onClick={handleReplay}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-primary-strong text-white font-black tracking-widest uppercase px-5 py-3 rounded-full hover:brightness-110 transition-all text-xs sm:text-sm"
            >
              <RotateCcw className="w-4 h-4 shrink-0" /> {hasToken ? "Play Again" : "Play Game"}
            </button>
            {!hasToken && (
              <button
                onClick={() => router.push("/")}
                className="flex-1 inline-flex items-center justify-center gap-2 border border-white/20 text-white font-bold tracking-widest uppercase px-5 py-3 rounded-full hover:bg-white/10 transition-all text-xs sm:text-sm"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" /> Different Game Mode
              </button>
            )}
            {hasToken && (
              <>
                <button
                  onClick={() => handleShare()}
                  className="flex-1 inline-flex items-center justify-center gap-2 border border-white/20 text-white font-bold tracking-widest uppercase px-5 py-3 rounded-full hover:bg-white/10 transition-all text-xs sm:text-sm"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  {copied ? "Copied!" : "Share Results"}
                </button>
                <button
                  onClick={() => router.push("/")}
                  className="flex-1 inline-flex items-center justify-center gap-2 border border-white/20 text-white font-bold tracking-widest uppercase px-5 py-3 rounded-full hover:bg-white/10 transition-all text-xs sm:text-sm"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" /> Home
                </button>
              </>
            )}
          </div>
          {shareError && <p role="alert" className="px-6 pb-5 text-center text-sm text-red-400">{shareError}</p>}
        </motion.div>

        {/* Scoring nudge */}
        {hasToken && dailyPack && <DailyPrompt pack={dailyPack} />}

        {hasToken && <ScoringNudge mode={mode} score={score} />}

        <RoundBreakdown
          rounds={session.rounds}
          mode={mode}
          returnTo={`/results?${new URLSearchParams({ gameId, mode, ...(username ? { username } : {}) })}`}
          showReportFlag={showReportFlag}
        />
      </div>
    </div>
  );
}
