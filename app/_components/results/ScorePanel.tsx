"use client";

import { CX, CY, GaugeDial, GaugeTicks } from "@/app/components/ui/Gauge";
import { Tachometer } from "@/app/components/ui/Tachometer";

const GAUGE_SIZE = 300;

interface Props {
  score: number;
  grade: string;
  gradeColor: string;
  approxMax: number;
}

export function ScorePanel({
  score,
  grade,
  gradeColor,
  approxMax,
}: Props) {
  return (
    <div className="grid grid-cols-2 border-t border-white/10">
      <div className="flex flex-col items-center justify-center py-4 sm:py-8 px-2 border-r border-white/10">
        <div
          className="relative mb-3 w-full"
          style={{ maxWidth: GAUGE_SIZE, aspectRatio: "1" }}
        >
          <svg viewBox="0 0 200 200" width="100%" height="100%">
            <GaugeDial id="score" />
            <GaugeTicks />

            {/* Grade */}
            <text
              x={CX}
              y={CY - 10}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="62"
              fontFamily="'Outfit', sans-serif"
              fontWeight="900"
              fill="currentColor"
              className={gradeColor}
            >
              {grade}
            </text>

            {/* Score */}
            <text
              x={CX}
              y={CY + 33}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="20"
              fontFamily="'Outfit', sans-serif"
              fontWeight="900"
              fill="white"
            >
              {score.toLocaleString()}
            </text>

            {/* Points label */}
            <text
              x={CX}
              y={CY + 48}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="7"
              fontFamily="monospace"
              letterSpacing="2"
              fill="#8a8a8a"
            >
              POINTS
            </text>
          </svg>
        </div>
        <p className="text-xs text-muted-foreground font-mono tracking-widest mt-3 uppercase">
          Driver Rating
        </p>
      </div>
      <div className="flex flex-col items-center justify-center pt-4 pb-2 sm:py-6 px-2">
        <Tachometer
          score={score}
          maxScore={approxMax}
          size={300}
          instanceId="results"
          variant="results"
        />
        <p className="text-xs text-muted-foreground font-mono tracking-widest mt-3 uppercase">
          Scored {approxMax > 0 ? Math.round(Math.min(score / approxMax, 1) * 100) : 0}% Overall
        </p>
      </div>
    </div>
  );
}
