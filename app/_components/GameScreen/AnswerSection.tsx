"use client";
// Mode-branching answer panel: choice grid for easy/practice, text inputs for hard modes, Give Up button.
import { AnimatePresence, motion } from "framer-motion";
import CustomModeInput from "../CustomModeInput";
import StandardModeInput from "../StandardModeInput";
import { ChoiceGrid } from "./ChoiceGrid";
import { GiveUpButton } from "./GiveUpButton";
import { SubmitError } from "./SubmitError";
import { GameMode } from "@/app/lib/constants";
import { needsYear } from "@/app/lib/mode-config";

const CHOICE_MODES: GameMode[] = [GameMode.Easy, GameMode.Practice, GameMode.Custom];

const PROMPT_LABELS: Record<GameMode, string> = {
  [GameMode.Daily]: "Choose the correct make & model",
  [GameMode.Easy]: "Choose the correct make & model",
  [GameMode.Custom]: "Type the make & model",
  [GameMode.Standard]: "Type make, model & year exactly",
  [GameMode.Hardcore]: "Type make, model & year exactly",
  [GameMode.TimeAttack]: "Type make, model & year before time runs out",
  [GameMode.Practice]: "Choose the correct make & model",
  [GameMode.HigherLower]: "Pick the older car",
  [GameMode.Decade]: "Type make, model & year exactly",
};

interface Props {
  mode: string;
  currentIndex: number;
  roundState: "answering" | "revealed";
  choices: { vehicleId: string; label: string }[];
  selectedEasyId: string | null;
  isSubmitting: boolean;
  hasSubmitError?: boolean;
  makes: string[];
  mediumYearGuessing: boolean;
  onEasyAnswer: (vehicleId: string) => void;
  onMediumSubmit: (make: string, model: string, year?: string) => void;
  onHardSubmit: (make: string, model: string, year: string) => void;
  onGiveUp: () => void;
  onRetry?: () => void;
}

export function AnswerSection({
  mode,
  currentIndex,
  roundState,
  choices,
  selectedEasyId,
  isSubmitting,
  hasSubmitError = false,
  makes,
  mediumYearGuessing,
  onEasyAnswer,
  onMediumSubmit,
  onHardSubmit,
  onGiveUp,
  onRetry = () => {},
}: Props) {
  const isLocked = isSubmitting || hasSubmitError || selectedEasyId !== null;

  return (
    <AnimatePresence mode="wait">
      {roundState === "answering" && (
        <motion.div
          key={`answer-${currentIndex}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="glass-panel rounded-2xl p-5 border border-white/10"
        >
          <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase mb-4">
            {PROMPT_LABELS[mode as GameMode] ?? ""}
          </p>

          {CHOICE_MODES.includes(mode as GameMode) && (
            <ChoiceGrid
              choices={choices}
              selectedId={selectedEasyId}
              isSubmitting={isSubmitting}
              isDisabled={isLocked}
              onChoose={onEasyAnswer}
            />
          )}

          {mode === GameMode.Custom && (
            <CustomModeInput
              makes={makes}
              showYear={mediumYearGuessing}
              disabled={isLocked}
              onSubmit={onMediumSubmit}
            />
          )}

          {needsYear(mode) && (
            <StandardModeInput
              makes={makes}
              disabled={isLocked}
              onSubmit={onHardSubmit}
            />
          )}

          {hasSubmitError && <SubmitError onRetry={onRetry} />}
          <GiveUpButton isDisabled={isLocked} onGiveUp={onGiveUp} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
