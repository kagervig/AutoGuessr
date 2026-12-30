"use client";
// Overlay shown after each Daily Challenge guess: correctness, points and bonuses.
import { motion } from "framer-motion";
import { Check, Trophy, Flame, Star } from "lucide-react";
import { RoundOverlay, ScoreCard, ScoreLine, RoundTotalLine, NoPointsLine } from "../RoundOverlay";
import type { ImageFeedbackProps } from "../RoundOverlay";
import type { DailyChallengeReveal } from "@/app/_hooks/useDailyChallengeSession";

const BONUS_LABELS: Record<string, { label: string; icon: React.ReactNode; colour: string }> = {
  hardcore: {
    label: "Hardcore image",
    icon: <Flame className="w-5 h-5 shrink-0 text-red-400" />,
    colour: "border-red-400/30 bg-red-400/10",
  },
  cotd: {
    label: "Car of the Day",
    icon: <Trophy className="w-5 h-5 shrink-0 text-orange-400" />,
    colour: "border-orange-400/30 bg-orange-400/10",
  },
  rareFind: {
    label: "Rare find",
    icon: <Star className="w-5 h-5 shrink-0 text-yellow-400" />,
    colour: "border-yellow-400/30 bg-yellow-400/10",
  },
};

interface Props extends ImageFeedbackProps {
  reveal: DailyChallengeReveal;
  round: number;
  totalRounds: number;
  totalScore: number;
  onNext: () => void;
}

export function RoundReveal({ reveal, round, totalRounds, totalScore, ...overlayProps }: Props) {
  const bonusPoints = reveal.bonusesEarned.reduce((sum, b) => sum + b.points, 0);

  return (
    <RoundOverlay
      isCorrect={reveal.correct}
      correctLabel={reveal.correctLabel}
      guessLabel={reveal.guessedLabel}
      isLast={round >= totalRounds}
      {...overlayProps}
    >
      <ScoreCard totalScore={totalScore}>
        {reveal.score > 0 ? (
          <ScoreLine
            icon={<Check className="w-5 h-5 shrink-0 text-white/50" />}
            label="Identified"
            value={`+${reveal.score - bonusPoints}`}
          />
        ) : (
          <NoPointsLine />
        )}
        {reveal.bonusesEarned.map((bonus) => {
          const meta = BONUS_LABELS[bonus.type];
          if (!meta) return null;
          return (
            <motion.div
              key={bonus.type}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3, type: "spring" }}
            >
              <ScoreLine
                icon={meta.icon}
                label={meta.label}
                value={`+${bonus.points.toLocaleString()}`}
                className={meta.colour}
                labelClassName="font-bold text-white/90"
              />
            </motion.div>
          );
        })}
        <RoundTotalLine points={reveal.score} />
      </ScoreCard>
    </RoundOverlay>
  );
}
