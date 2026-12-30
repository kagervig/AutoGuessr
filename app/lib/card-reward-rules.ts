// How many cards each way of earning them gives, and which ones. Every number is here so it can be tuned in one place.
import type { BattleMode } from "./battle-rules";
import type { RARITIES } from "./constants";
import { RANKS } from "./levels";

type CardRarity = (typeof RARITIES)[number];

export const CARDS_PER_DAILY = 2;

/** Dealt once to each player: a card for each of the seven stats, and one well-known car. */
export const STARTER_PACK = { statCards: 7, iconCards: 1, uncommonStatCards: 1 };

/** Shared by both modes, and counted by the UTC day. */
export const BATTLE_CARDS_PER_DAY = 1;
const BATTLE_OFFERS: Record<BattleMode, readonly CardRarity[]> = {
  easy: ["common", "uncommon"],
  blind: ["common", "uncommon", "rare", "ultra_rare"],
};

/** One card every few levels, chosen from a few. */
export const LEVEL_CARD = { levelsPerCard: 5, choices: 3, maxRareChoices: 1 };

/** Whether winning a match lets the player keep a car of this rarity that they beat. */
export function canOfferAfterBattle(mode: BattleMode, rarity: CardRarity): boolean {
  return BATTLE_OFFERS[mode].includes(rarity);
}

/** The levels a player has reached that haven't given their card yet, lowest first. */
export function getOwedLevels(level: number, paidLevels: readonly number[]): number[] {
  const { levelsPerCard } = LEVEL_CARD;
  return Array.from({ length: Math.floor(level / levelsPerCard) }, (_, i) => (i + 1) * levelsPerCard)
    .filter((reached) => !paidLevels.includes(reached));
}

/** Reaching a new rank gives a holo card. The first rank is where everyone starts, so it gives none. */
export function isHoloLevel(level: number): boolean {
  return RANKS.slice(1).some((rank) => rank.level === level);
}
