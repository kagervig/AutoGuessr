// Chooses the cars in a starter pack: one for each stat, and one that everybody knows.
import { type BattleCar, getBestStat } from "./battle-rules";
import { BATTLE_STATS } from "./battle-stats";
import type { RARITIES } from "./constants";
import { shuffle } from "./game";
import { STARTER_CARS, type StarterSlot } from "./starter-cars";

type CardRarity = (typeof RARITIES)[number];

export interface StarterCar extends BattleCar {
  /** The car's CarStats key, which the approved list uses. */
  key: string;
  cardRarity: CardRarity;
}

/**
 * Deals cars the player doesn't have. One of the stat cards is uncommon, and the rest of the pack is common.
 * Null when there aren't enough cars.
 */
export function dealStarterCars<T extends StarterCar>(
  cars: readonly T[], ownedIds: readonly string[], random: () => number = Math.random,
): T[] | null {
  const owned = new Set(ownedIds);
  let left = shuffle(cars.filter(({ id }) => !owned.has(id)), random);
  const dealt: T[] = [];

  function deal(slot: StarterSlot, rarity: CardRarity): boolean {
    const car = findApproved(left, slot, rarity) ?? findBackup(left, slot, rarity);
    if (!car) return false;
    dealt.push(car);
    left = left.filter(({ id }) => id !== car.id);
    return true;
  }

  const stats = shuffle([...BATTLE_STATS], random);
  const uncommonStat = stats.find((stat) => findApproved(left, stat, "uncommon")) ?? stats[0];
  const isFull = stats.every((stat) => deal(stat, stat === uncommonStat ? "uncommon" : "common")) && deal("icon", "common");
  return isFull ? shuffle(dealt, random) : null;
}

function findApproved<T extends StarterCar>(cars: T[], slot: StarterSlot, rarity: CardRarity): T | undefined {
  return cars.find((car) => car.cardRarity === rarity && STARTER_CARS[slot].includes(car.key));
}

/** For when none of a slot's approved cars has a photo, or the player has them all. */
function findBackup<T extends StarterCar>(cars: T[], slot: StarterSlot, rarity: CardRarity): T | undefined {
  return cars.find((car) => car.cardRarity === rarity && (slot === "icon" || getBestStat(car)?.stat === slot));
}
