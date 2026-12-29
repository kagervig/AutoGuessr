"use client";
// The four answers under a card, coloured by result once the round has been answered.
import { useEffect, useRef } from "react";
import { cn } from "@/app/lib/utils";
import styles from "./DailyPack.module.css";

interface Props {
  choices: { vehicleId: string; label: string }[];
  selectedId: string | null;
  /** Set once the round has been answered. */
  correctLabel: string | null;
  isDisabled: boolean;
  onChoose: (vehicleId: string) => void;
}

export function AnswerButtons({ choices, selectedId, correctLabel, isDisabled, onChoose }: Props) {
  const groupRef = useRef<HTMLDivElement>(null);

  // The Next button that led here has gone, which would send keyboard players back to the top of the page.
  useEffect(() => {
    if (document.activeElement === document.body) groupRef.current?.focus({ preventScroll: true });
  }, []);

  function getResultClass(choice: Props["choices"][number]) {
    const isSelected = choice.vehicleId === selectedId;
    if (correctLabel === null) return isSelected && styles.chosen;
    if (choice.label === correctLabel) return styles.right;
    return isSelected ? styles.wrong : styles.dimmed;
  }

  return (
    <div ref={groupRef} tabIndex={-1} className={styles.answers} role="group" aria-label="Which car is this?">
      {choices.map((choice, i) => (
        <button
          key={choice.vehicleId}
          type="button"
          disabled={isDisabled}
          aria-pressed={choice.vehicleId === selectedId}
          onClick={() => onChoose(choice.vehicleId)}
          className={cn(styles.answer, getResultClass(choice))}
        >
          <i aria-hidden="true">{String.fromCharCode(65 + i)}</i>
          <span>{choice.label}</span>
        </button>
      ))}
    </div>
  );
}
