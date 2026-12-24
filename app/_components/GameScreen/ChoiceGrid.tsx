"use client";
// Multiple-choice answer buttons shared by the choice-based modes and the Daily Challenge.
import { motion } from "framer-motion";
import { cn } from "@/app/lib/utils";

interface Props {
  choices: { vehicleId: string; label: string }[];
  selectedId: string | null;
  isSubmitting: boolean;
  isDisabled: boolean;
  onChoose: (vehicleId: string) => void;
}

export function ChoiceGrid({ choices, selectedId, isSubmitting, isDisabled, onChoose }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {choices.map((choice, i) => {
        const isSelected = selectedId === choice.vehicleId;
        return (
          <motion.button
            key={choice.vehicleId}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            whileTap={{ scale: 0.95 }}
            transition={{ delay: i * 0.06 }}
            onClick={() => onChoose(choice.vehicleId)}
            disabled={isDisabled}
            aria-pressed={isSelected}
            className={cn(
              "relative group p-4 rounded-xl border-2 text-left transition-all duration-200 font-bold text-sm tracking-wide overflow-hidden disabled:pointer-events-none",
              isSelected
                ? "border-primary/60 bg-primary/10"
                : "border-white/10 bg-white/5 hover:border-primary/60 hover:bg-primary/10",
            )}
          >
            <span aria-hidden="true" className="absolute top-2 right-3 text-xs font-mono text-white/50 group-hover:text-primary transition-colors">
              {isSelected && isSubmitting ? (
                <span className="inline-block w-3 h-3 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              ) : (
                String.fromCharCode(65 + i)
              )}
            </span>
            {choice.label}
          </motion.button>
        );
      })}
    </div>
  );
}
