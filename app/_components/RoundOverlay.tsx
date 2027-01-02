"use client";
// Overlay shown after each guess: result, score card, image feedback and the button to continue.
import { useId } from "react";
import { motion } from "framer-motion";
import { Check, X, ChevronRight, Trophy } from "lucide-react";
import { Dialog } from "@/app/components/ui/Dialog";
import { cn } from "@/app/lib/utils";
import { ImageFeedbackButtons } from "./ImageFeedbackButtons";
import type { ImageFeedbackProps } from "./ImageFeedbackButtons";

interface OverlayProps extends ImageFeedbackProps {
  isCorrect: boolean;
  correctLabel: string;
  guessLabel: string;
  isLast: boolean;
  onNext: () => void;
  /** False when the round shows more than one image, so a rating would be unclear. */
  hasImageFeedback?: boolean;
  children: React.ReactNode;
}

export function RoundOverlay({
  isCorrect,
  correctLabel,
  guessLabel,
  isLast,
  imageRating,
  imageReported,
  onRate,
  onReport,
  onNext,
  hasImageFeedback = true,
  children,
}: OverlayProps) {
  const titleId = useId();
  const answerId = useId();

  return (
    <Dialog
      labelledBy={titleId}
      describedBy={answerId}
      className="text-center max-w-sm w-full px-6 overflow-y-auto max-h-screen py-6"
    >
      <div
        className={cn(
          "w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-2xl",
          isCorrect
            ? "bg-green-500/20 shadow-green-500/30"
            : "bg-red-600/20 shadow-red-600/30",
        )}
      >
        {isCorrect ? (
          <Check className="w-10 h-10 text-green-400" strokeWidth={3} />
        ) : (
          <X className="w-10 h-10 text-red-400" strokeWidth={3} />
        )}
      </div>

      <p
        id={titleId}
        className={cn(
          "text-2xl font-black tracking-widest uppercase mb-1",
          isCorrect ? "text-green-400" : "text-red-400",
        )}
      >
        {isCorrect ? "Nailed it!" : "Miss!"}
      </p>

      <p id={answerId} className="text-sm text-muted-foreground mb-1">
        {correctLabel}
      </p>
      {!isCorrect && guessLabel && (
        <p className="text-xs text-red-400 mb-4">
          You said: {guessLabel}
        </p>
      )}
      {isCorrect && <div className="mb-4" />}

      {children}

      {hasImageFeedback && (
        <div className="flex items-center justify-center gap-3 mb-8">
          <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
            Rate Image
          </span>
          <ImageFeedbackButtons
            imageRating={imageRating}
            imageReported={imageReported}
            onRate={onRate}
            onReport={onReport}
          />
        </div>
      )}

      <button
        onClick={onNext}
        className="inline-flex items-center gap-2 bg-white text-black font-black tracking-widest uppercase px-8 py-3 rounded-full hover:bg-primary-strong hover:text-white transition-all duration-200 shadow-lg hover:shadow-primary/40"
      >
        {isLast ? (
          <>
            <Trophy className="w-5 h-5" /> See Results
          </>
        ) : (
          <>
            Next Round <ChevronRight className="w-5 h-5" />
          </>
        )}
      </button>
    </Dialog>
  );
}

// Card listing how the round's points were earned, with the running total underneath.
export function ScoreCard({ totalScore, children }: { totalScore: number; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="w-full mb-6 text-left bg-card border border-white/10 rounded-2xl p-4"
    >
      <p className="text-xs font-mono tracking-widest uppercase text-white/50 mb-2">
        Round score
      </p>
      <div className="space-y-2">{children}</div>
      <div className="border-t border-white/10 mt-3 pt-3 flex items-center justify-between">
        <span className="text-xs font-bold tracking-widest text-white/50 uppercase">
          Total Score
        </span>
        <span className="text-lg font-black text-white">
          {totalScore.toLocaleString()}
        </span>
      </div>
    </motion.div>
  );
}

interface ScoreLineProps {
  icon?: React.ReactNode;
  label: React.ReactNode;
  value: string;
  className?: string;
  labelClassName?: string;
  valueClassName?: string;
}

export function ScoreLine({ icon, label, value, className, labelClassName, valueClassName }: ScoreLineProps) {
  return (
    <div className={cn("flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/5 px-4 py-3", className)}>
      <div className="flex items-center gap-3">
        {icon}
        <span className={cn("text-sm text-white/80", labelClassName)}>{label}</span>
      </div>
      <span className={cn("text-sm font-black text-white", valueClassName)}>{value}</span>
    </div>
  );
}

export function RoundTotalLine({ points }: { points: number }) {
  return (
    <ScoreLine
      label="Total"
      value={`+${points.toLocaleString()}`}
      className="border-primary/30 bg-primary/10"
      labelClassName="font-black text-primary uppercase tracking-widest"
      valueClassName="text-base text-primary"
    />
  );
}

export function NoPointsLine() {
  return (
    <ScoreLine
      label="No points scored"
      value="0"
      labelClassName="text-white/60"
      valueClassName="text-white/60"
    />
  );
}
