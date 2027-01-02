"use client";
// Every avatar, with the ones a player has unlocked to choose from.
import { Check, Lock } from "lucide-react";
import { AVATARS, AVATAR_TYPES, describeUnlock, isAvatarUnlocked, type AvatarId } from "@/app/lib/avatars";
import type { EarnedBadge } from "@/app/lib/badges";
import { AvatarIcon } from "./AvatarIcon";
import styles from "./Profile.module.css";

interface Props {
  level: number;
  badges: EarnedBadge[];
  avatarId: AvatarId;
  /** Only a player who is signed in has somewhere to save it. */
  canChoose: boolean;
  onChoose: (id: AvatarId) => void;
}

export function AvatarPicker({ level, badges, avatarId, canChoose, onChoose }: Props) {
  return (
    <section aria-labelledby="avatars-title" className={styles.avatars}>
      <h2 id="avatars-title" className={styles.heading}>Avatars</h2>
      {!canChoose && <p className={styles.small}>Sign in to choose one.</p>}
      {AVATAR_TYPES.map((type) => (
        <div key={type} role="group" aria-label={type}>
          <h3>{type}</h3>
          <ul>
            {AVATARS.filter((avatar) => avatar.type === type).map((avatar) => {
              const isLocked = !isAvatarUnlocked(avatar, level, badges);
              const isChosen = avatar.id === avatarId;
              return (
                <li key={avatar.id}>
                  <button
                    type="button"
                    aria-pressed={isChosen}
                    disabled={isLocked || (!canChoose && !isChosen)}
                    onClick={() => onChoose(avatar.id)}
                  >
                    <span className={styles.pin} data-locked={isLocked}>
                      <AvatarIcon id={avatar.id} />
                      {isLocked && <Lock aria-hidden="true" />}
                      {isChosen && <Check aria-hidden="true" />}
                    </span>
                    {avatar.name}
                    {isLocked && <small>{describeUnlock(avatar)}</small>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
