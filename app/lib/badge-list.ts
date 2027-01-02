// Works out what to show for each badge: the tier a player has, and what earns the next one.
import { BADGES, getGoals, type Badge, type BadgeId, type BadgeTier, type EarnedBadge } from "./badges";

export interface ShownBadge {
  id: BadgeId;
  name: string;
  /** The highest tier earned, or null. */
  tier: BadgeTier | null;
  description: string;
  /** What to do for the next tier. Null when there isn't one. */
  next: string | null;
  isHidden: boolean;
}

export function listBadges(earned: EarnedBadge[]): ShownBadge[] {
  return BADGES.map((badge: Badge & { id: BadgeId }) => {
    const tiers = earned.filter(({ id }) => id === badge.id).map(({ tier }) => tier);
    const tier = tiers.length > 0 ? (Math.max(...tiers) as BadgeTier) : null;
    const goals = getGoals(badge);
    const reached = goals.find((goal) => goal.tier === tier);
    const next = goals.find((goal) => goal.tier > (tier ?? 0));
    const isHidden = Boolean(badge.isSecret) && !tier;
    return {
      id: badge.id,
      name: isHidden ? "Secret badge" : badge.name,
      tier,
      description: isHidden ? "Keep playing to find it" : badge.describe((reached ?? next ?? goals[0]).goal),
      next: tier && next ? badge.describe(next.goal) : null,
      isHidden,
    };
  });
}

export function countEarned(earned: EarnedBadge[]): number {
  return new Set(earned.map(({ id }) => id)).size;
}
