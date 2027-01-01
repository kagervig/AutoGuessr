"use client";

import { motion } from "framer-motion";
import {
  Zap,
  Star,
  Trophy,
  CheckCircle2,
  Target,
  Calendar,
  Clock,
} from "lucide-react";
import { RoundOverlay, ScoreCard, ScoreLine, RoundTotalLine, NoPointsLine } from "./RoundOverlay";
import type { ImageFeedbackProps } from "./ImageFeedbackButtons";
import type { CardVehicle } from "@/app/_hooks/useDailyChallengeSession";

const LINE_ICON_CLASS = "w-5 h-5 shrink-0 text-white/50";
const BONUS_LINE = {
  className: "border-yellow-400/20 bg-yellow-400/5",
  labelClassName: "text-yellow-400/80",
  valueClassName: "text-yellow-400",
};

export interface PointsBreakdown {
  makePoints: number;
  modelPoints: number;
  yearBonus: number | null;
  yearDelta?: number | null;
  timeBonus: number;
  modeMultiplier: number;
  proBonus: number;
  dailyDiscoveryBonus?: number;
}

export interface RevealInfo {
  correctLabel: string;
  guessLabel: string;
  isCorrect: boolean;
  pointsEarned: number;
  breakdown?: PointsBreakdown;
  vehicle?: CardVehicle;
}

function BreakdownLines({ breakdown }: { breakdown: PointsBreakdown }) {
  const { makePoints, modelPoints, yearBonus, yearDelta, timeBonus, modeMultiplier, proBonus, dailyDiscoveryBonus = 0 } = breakdown;
  return (
    <>
      {makePoints > 0 && (
        <ScoreLine icon={<CheckCircle2 className={LINE_ICON_CLASS} />} label="Correct make" value={`+${makePoints}`} />
      )}
      {modelPoints > 0 && (
        <ScoreLine icon={<Target className={LINE_ICON_CLASS} />} label="Correct model" value={`+${modelPoints}`} />
      )}
      {yearBonus != null && yearBonus > 0 && (
        <ScoreLine
          icon={<Calendar className={LINE_ICON_CLASS} />}
          label={
            <>
              Year bonus
              {yearDelta != null && yearDelta > 0 && (
                <span className="text-white/50 ml-1">({yearDelta} off)</span>
              )}
            </>
          }
          value={`+${yearBonus}`}
        />
      )}
      {timeBonus > 0 && (
        <ScoreLine icon={<Clock className={LINE_ICON_CLASS} />} label="Speed bonus" value={`+${timeBonus}`} />
      )}
      {modeMultiplier > 1 && (
        <ScoreLine
          icon={<Star className="w-5 h-5 shrink-0 text-yellow-400/70" />}
          label="Difficulty multiplier"
          value={`×${modeMultiplier.toFixed(1)}`}
          {...BONUS_LINE}
        />
      )}
      {proBonus > 0 && (
        <ScoreLine
          icon={<Zap className="w-5 h-5 shrink-0 text-yellow-400/70" />}
          label="Rare find"
          value={`+${proBonus}`}
          {...BONUS_LINE}
        />
      )}
      {dailyDiscoveryBonus > 0 && (
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.3, type: "spring" }}
        >
          <ScoreLine
            icon={<Trophy className="w-5 h-5 shrink-0 text-orange-400" />}
            label="Daily Discovery"
            value={`+${dailyDiscoveryBonus.toLocaleString()}`}
            className="border-orange-400/30 bg-orange-400/10"
            labelClassName="text-orange-300 font-bold"
            valueClassName="text-orange-400"
          />
        </motion.div>
      )}
    </>
  );
}

export function RoundResult({
  reveal,
  isLast,
  totalScore,
  imageRating,
  imageReported,
  onRate,
  onReport,
  onNext,
  hasImageFeedback,
}: {
  reveal: RevealInfo;
  isLast: boolean;
  totalScore: number;
  onNext: () => void;
  hasImageFeedback?: boolean;
} & ImageFeedbackProps) {
  return (
    <RoundOverlay
      isCorrect={reveal.isCorrect}
      correctLabel={reveal.correctLabel}
      guessLabel={reveal.guessLabel}
      isLast={isLast}
      imageRating={imageRating}
      imageReported={imageReported}
      onRate={onRate}
      onReport={onReport}
      onNext={onNext}
      hasImageFeedback={hasImageFeedback}
    >
      {reveal.pointsEarned > 0 && !reveal.breakdown ? (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring" }}
          className="inline-flex items-center gap-2 bg-primary/20 border border-primary/40 text-primary rounded-full px-5 py-2 font-black text-xl tracking-wider mb-6"
        >
          <Zap className="w-5 h-5" />+{reveal.pointsEarned.toLocaleString()}{" "}
          pts
        </motion.div>
      ) : (
        <ScoreCard totalScore={totalScore}>
          {reveal.pointsEarned > 0 && reveal.breakdown ? (
            <>
              <BreakdownLines breakdown={reveal.breakdown} />
              <RoundTotalLine points={reveal.pointsEarned} />
            </>
          ) : (
            <NoPointsLine />
          )}
        </ScoreCard>
      )}
    </RoundOverlay>
  );
}
