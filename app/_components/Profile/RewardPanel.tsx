"use client";
// The XP and badges a game gave. The rev gauge climbs, and a new level hits the red line and brings a new licence.
import { useEffect, useRef, useState } from "react";
import { CX, CY, describeArc, GaugeDial, GaugeTicks, START_ANGLE, SWEEP, TRACK_R } from "@/app/components/ui/Gauge";
import { useProfile } from "@/app/_hooks/useProfile";
import type { Rewards } from "@/app/lib/awards";
import { AVATARS, findNewAvatars } from "@/app/lib/avatars";
import { TIER_NAMES, type EarnedBadge } from "@/app/lib/badges";
import type { LevelProgress } from "@/app/lib/levels";
import { easeInOut, prefersCalmMotion, tween, wait } from "../DailyPack/motion";
import { AvatarIcon } from "./AvatarIcon";
import { BadgeIcon } from "./BadgeIcon";
import { listBadges } from "@/app/lib/badge-list";
import { LicenceCard } from "./LicenceCard";
import styles from "./Profile.module.css";

const START_DELAY_MS = 500;
const SWEEP_MS = 1100;
const RED_LINE_HOLD_MS = 350;
/** The gauge can't draw an arc with no length. */
const SMALLEST_ARC = 0.001;
const RED_LINE = 0.85;

type Source = { gameId: string } | { battleId: string } | { dailySessionId: string };

export function RewardPanel(source: Source) {
  const rewards = useRewards(source);
  if (!rewards || (rewards.gained === 0 && rewards.badges.length === 0)) return null;
  return <RewardDetails rewards={rewards} />;
}

function useRewards(source: Source): Rewards | null {
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const query = new URLSearchParams(source).toString();
  useEffect(() => {
    let isCancelled = false;
    fetch(`/api/player/rewards?${query}`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((loaded: Rewards | null) => { if (!isCancelled) setRewards(loaded); });
    return () => { isCancelled = true; };
  }, [query]);
  return rewards;
}

function RewardDetails({ rewards: { gained, before, after, badges } }: { rewards: Rewards }) {
  const { level, share, isDone } = useClimb(before, after);
  const profile = useProfile();
  const newAvatars = findNewAvatars(before.level, after.level, badges);
  const hasLevelledUp = after.level > before.level;
  return (
    <section aria-label="XP earned" className={styles.rewards}>
      <div className={styles.gauge}>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <GaugeDial id="xp" />
          <GaugeTicks />
          <path d={describeArc(CX, CY, TRACK_R, START_ANGLE + SWEEP * RED_LINE, START_ANGLE + SWEEP)} className={styles.redLine} />
          <path
            d={describeArc(CX, CY, TRACK_R, START_ANGLE, START_ANGLE + SWEEP * Math.max(SMALLEST_ARC, share))}
            className={styles.revs}
          />
        </svg>
        <p><small>Level</small>{level}</p>
      </div>
      <div className={styles.gained}>
        <p className={styles.xp}>+{gained} XP</p>
        <p role="status">
          {hasLevelledUp && isDone ? `Level ${after.level} reached.` : `${after.xpForLevel - after.xpIntoLevel} XP to level ${after.level + 1}`}
        </p>
      </div>
      {hasLevelledUp && isDone && (
        <div className={styles.newLicence}>
          <LicenceCard
            username={profile?.username ?? null}
            avatarId={profile?.avatarId ?? AVATARS[0].id}
            progress={after}
          />
        </div>
      )}
      {badges.length > 0 && <NewBadges badges={badges} />}
      {newAvatars.length > 0 && isDone && (
        <ul className={styles.newBadges}>
          {newAvatars.map(({ id, name }) => (
            <li key={id}>
              <div><AvatarIcon id={id} /></div>
              <p><b>{name}</b><br />New avatar unlocked</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function NewBadges({ badges }: { badges: EarnedBadge[] }) {
  const shown = listBadges(badges).filter(({ tier }) => tier !== null);
  return (
    <ul className={styles.newBadges}>
      {shown.map(({ id, name, tier, description }) => (
        <li key={id}>
          <div><BadgeIcon id={id} tier={tier} /></div>
          <p><b>{name}</b> {tier && TIER_NAMES[tier]}<br />{description}</p>
        </li>
      ))}
    </ul>
  );
}

/** Moves the gauge from one level to another, passing the red line at each new one. */
function useClimb(before: LevelProgress, after: LevelProgress) {
  const [state, setState] = useState(() => ({ level: before.level, share: getShare(before), isDone: false }));
  const startRef = useRef({ before, after });

  useEffect(() => {
    let isHere = true;
    const { before: from, after: to } = startRef.current;
    const finish = () => setState({ level: to.level, share: getShare(to), isDone: true });

    async function climb() {
      await wait(START_DELAY_MS);
      let share = getShare(from);
      for (let level = from.level; level <= to.level && isHere; level++) {
        const start = share;
        const end = level < to.level ? 1 : getShare(to);
        await tween(SWEEP_MS, (t) => { if (isHere) setState({ level, share: start + (end - start) * t, isDone: false }); }, easeInOut);
        if (level < to.level) await wait(RED_LINE_HOLD_MS);
        share = 0;
      }
      if (isHere) finish();
    }
    if (prefersCalmMotion()) finish();
    else climb();
    return () => { isHere = false; };
  }, []);
  return state;
}

function getShare({ xpIntoLevel, xpForLevel }: LevelProgress): number {
  return xpIntoLevel / xpForLevel;
}
