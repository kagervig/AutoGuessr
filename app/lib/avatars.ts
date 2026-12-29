// The avatars players can pick, and what unlocks each one.
import { findBadge, getGoals, type BadgeId, type EarnedBadge } from "./badges";

export const AVATAR_TYPES = ["Helmets", "Rims", "Steering wheels", "Keys"] as const;

interface Avatar {
  id: string;
  name: string;
  type: (typeof AVATAR_TYPES)[number];
  /** The level or badge it takes. Everyone has the ones with neither. */
  level?: number;
  badge?: BadgeId;
}

/** In the order they are shown. The first is everyone's until they pick another. */
export const AVATARS = [
  { id: "plain-helmet", name: "Plain Helmet", type: "Helmets" },
  { id: "seventies-helmet", name: "Seventies", type: "Helmets" },
  { id: "rally-helmet", name: "Co-driver", type: "Helmets" },
  { id: "karting-helmet", name: "Karting", type: "Helmets", level: 3 },
  { id: "grand-prix-helmet", name: "Grand Prix", type: "Helmets", level: 10 },
  { id: "champion-helmet", name: "Champion", type: "Helmets", level: 50 },
  { id: "drag-helmet", name: "Drag Racer", type: "Helmets", badge: "time-attack" },
  { id: "half-helmet", name: "Pudding Bowl", type: "Helmets", badge: "decade" },
  { id: "alloy-rim", name: "Alloy", type: "Rims" },
  { id: "steel-rim", name: "Steelie", type: "Rims" },
  { id: "wire-rim", name: "Wire Spoke", type: "Rims" },
  { id: "deep-dish-rim", name: "Deep Dish", type: "Rims", level: 5 },
  { id: "turbofan-rim", name: "Turbofan", type: "Rims", level: 20 },
  { id: "mesh-rim", name: "Gold Mesh", type: "Rims", level: 35 },
  { id: "off-road-rim", name: "Off-road", type: "Rims", badge: "community" },
  { id: "whitewall-rim", name: "Whitewall", type: "Rims", badge: "country-sets" },
  { id: "classic-wheel", name: "Classic", type: "Steering wheels" },
  { id: "truck-wheel", name: "Trucker", type: "Steering wheels" },
  { id: "eighties-wheel", name: "Eighties", type: "Steering wheels" },
  { id: "sport-wheel", name: "Sport", type: "Steering wheels", level: 7 },
  { id: "formula-wheel", name: "Formula", type: "Steering wheels", badge: "perfect-daily" },
  { id: "rally-wheel", name: "Rally", type: "Steering wheels", badge: "clean-hardcore" },
  { id: "classic-key", name: "Classic Key", type: "Keys" },
  { id: "folding-key", name: "Folding Key", type: "Keys" },
  { id: "leather-key", name: "Leather Tag", type: "Keys" },
  { id: "remote-key", name: "Nineties Remote", type: "Keys", level: 2 },
  { id: "card-key", name: "Key Card", type: "Keys", badge: "quick" },
  { id: "dice-key", name: "Fuzzy Dice", type: "Keys", badge: "streak" },
  { id: "barn-key", name: "Barn Key", type: "Keys", badge: "barn-find" },
  { id: "gold-key", name: "Gold Key", type: "Keys", badge: "full-binder" },
] as const satisfies readonly Avatar[];
export type AvatarId = (typeof AVATARS)[number]["id"];

export function findAvatar(id: unknown): (Avatar & { id: AvatarId }) | undefined {
  return AVATARS.find((avatar) => avatar.id === id);
}

/** The avatar a player picked, or the first one when they haven't. */
export function toAvatarId(saved: string | null): AvatarId {
  return findAvatar(saved)?.id ?? AVATARS[0].id;
}

export function isAvatarUnlocked({ level = 1, badge }: Avatar, playerLevel: number, earned: EarnedBadge[]): boolean {
  return playerLevel >= level && (!badge || earned.some(({ id }) => id === badge));
}

/** The avatars that a new level and new badges have just unlocked. */
export function findNewAvatars(fromLevel: number, toLevel: number, newBadges: EarnedBadge[]) {
  return AVATARS.filter(({ level, badge }: Avatar) => {
    if (level) return level > fromLevel && level <= toLevel;
    const needed = badge && findBadge(badge);
    // A higher tier of a badge the player already had unlocks nothing more.
    if (!needed) return false;
    const [{ tier: firstTier }] = getGoals(needed);
    return newBadges.some(({ id, tier }) => id === badge && tier === firstTier);
  });
}

/** What a player has to do for an avatar, or null when it is everyone's. */
export function describeUnlock({ level, badge }: Avatar): string | null {
  if (level) return `Level ${level}`;
  const needed = badge && findBadge(badge);
  if (!needed) return null;
  return needed.isSecret ? "A certain secret badge" : needed.describe(getGoals(needed)[0].goal);
}
