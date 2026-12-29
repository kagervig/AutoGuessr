"use client";
// The binder covers, with the ones a player has unlocked to choose from.
import { Check, Lock } from "lucide-react";
import { COVERS, getCoverStyle, type CoverId } from "@/app/lib/covers";
import styles from "./Profile.module.css";

interface Props {
  level: number;
  coverId: CoverId;
  /** Only a player who is signed in has somewhere to save it. */
  canChoose: boolean;
  onChoose: (id: CoverId) => void;
}

export function CoverPicker({ level, coverId, canChoose, onChoose }: Props) {
  return (
    <section aria-labelledby="covers-title">
      <h2 id="covers-title" className={styles.heading}>Binder covers</h2>
      <ul className={styles.covers}>
        {COVERS.map((cover) => {
          const isLocked = cover.level > level;
          const isChosen = cover.id === coverId;
          return (
            <li key={cover.id}>
              <button
                type="button"
                aria-pressed={isChosen}
                disabled={isLocked || (!canChoose && !isChosen)}
                onClick={() => onChoose(cover.id)}
              >
                <span className={styles.swatch} style={getCoverStyle(cover)} data-locked={isLocked}>
                  <b aria-hidden="true">My deck</b>
                  {isLocked && <Lock aria-hidden="true" />}
                  {isChosen && <Check aria-hidden="true" />}
                </span>
                {cover.name}
                {isLocked && <small>Level {cover.level}</small>}
              </button>
            </li>
          );
        })}
      </ul>
      {!canChoose && <p className={styles.small}>Sign in to change your cover.</p>}
    </section>
  );
}
