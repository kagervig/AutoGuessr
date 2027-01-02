"use client";
// Every badge, with the player's own filled in and the rest as outlines.
import { TIER_NAMES, type EarnedBadge } from "@/app/lib/badges";
import { BadgeIcon } from "./BadgeIcon";
import { countEarned, listBadges } from "@/app/lib/badge-list";
import styles from "./Profile.module.css";

export function BadgeGrid({ earned }: { earned: EarnedBadge[] }) {
  const badges = listBadges(earned);
  return (
    <section aria-labelledby="badges-title">
      <h2 id="badges-title" className={styles.heading}>
        Badges <small>{countEarned(earned)} of {badges.length}</small>
      </h2>
      <ul className={styles.badges}>
        {badges.map(({ id, name, tier, description, next, isHidden }) => (
          <li key={id} data-earned={tier !== null}>
            <div><BadgeIcon id={id} tier={tier} isHidden={isHidden} /></div>
            <h3>{name}</h3>
            {tier && <p className={styles.tier}>{TIER_NAMES[tier]}</p>}
            <p>{description}</p>
            {next && <p>Next: {next}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
