// A player's driver's licence: their name, rank and level, and how far they are to the next one.
import type { CSSProperties } from "react";
import type { AvatarId } from "@/app/lib/avatars";
import type { LevelProgress } from "@/app/lib/levels";
import { AvatarIcon } from "./AvatarIcon";
import styles from "./Profile.module.css";

interface Props {
  /** Null for a player who hasn't chosen a name. */
  username: string | null;
  avatarId: AvatarId;
  progress: LevelProgress;
  children?: React.ReactNode;
}

export function LicenceCard({ username, avatarId, progress, children }: Props) {
  const { level, rank, xp, xpIntoLevel, xpForLevel } = progress;
  return (
    <div className={styles.licence} data-rank={rank}>
      <p className={styles.licenceTitle}>AutoGuessr driver&apos;s licence</p>
      <div className={styles.holder}>
        <div className={styles.photo}><AvatarIcon id={avatarId} /></div>
        <p className={styles.driver}>{username ?? "Guest driver"}</p>
      </div>
      <dl>
        <div><dt>Class</dt><dd>{rank}</dd></div>
        <div><dt>Level</dt><dd>{level}</dd></div>
        <div><dt>XP</dt><dd>{xp.toLocaleString("en-CA")}</dd></div>
      </dl>
      <div
        role="progressbar"
        aria-label={`Progress to level ${level + 1}`}
        aria-valuenow={xpIntoLevel}
        aria-valuemin={0}
        aria-valuemax={xpForLevel}
        className={styles.bar}
        style={{ "--share": xpIntoLevel / xpForLevel } as CSSProperties}
      />
      <p className={styles.toNext}>{(xpForLevel - xpIntoLevel).toLocaleString("en-CA")} XP to level {level + 1}</p>
      {children}
    </div>
  );
}
