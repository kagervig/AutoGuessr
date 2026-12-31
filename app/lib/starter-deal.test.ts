// Tests for which cars are dealt into a starter pack.
import { describe, expect, it } from "vitest";
import type { BattleCar } from "./battle-rules";
import { BATTLE_STATS, type BattleStatKey } from "./battle-stats";
import { createSeededRandom } from "./seeded-random";
import { STARTER_CARS } from "./starter-cars";
import { dealStarterCars, type StarterCar } from "./starter-deal";

function makeCar(key: string, cardRarity: StarterCar["cardRarity"], bestStat?: BattleStatKey): StarterCar {
  const stats: Omit<BattleCar, "id" | "ranks"> = {
    powerHp: 100, topSpeedKmh: 150, zeroTo100: 12, weightKg: 1000, engineCc: 1500, marketValueUsd: 9000, numberBuilt: 5000,
  };
  return { ...stats, id: key, key, cardRarity, ranks: BATTLE_STATS.map((stat) => (stat === bestStat ? 0.95 : 0.5)) };
}

/** Two common cars and an uncommon one from every slot of the approved list. */
const APPROVED = Object.values(STARTER_CARS).flatMap(([a, b, c]) => [
  makeCar(a, "common"), makeCar(b, "common"), makeCar(c, "uncommon"),
]);
/** Cars that aren't on the list, one of each rarity for every stat. */
const OTHERS = BATTLE_STATS.flatMap((stat) => [
  makeCar(`other-common-${stat}`, "common", stat), makeCar(`other-uncommon-${stat}`, "uncommon", stat),
  makeCar(`other-rare-${stat}`, "rare", stat),
]);

const deal = (cars: StarterCar[], ownedIds: string[] = [], seed = "a") =>
  dealStarterCars(cars, ownedIds, createSeededRandom(seed)) ?? [];

describe("dealStarterCars", () => {
  it("deals eight different cars", () => {
    expect(new Set(deal(APPROVED).map(({ id }) => id)).size).toBe(8);
  });

  it.each(["a", "b", "c", "d", "e"])("deals exactly one uncommon car, with draw %s", (seed) => {
    expect(deal(APPROVED, [], seed).filter(({ cardRarity }) => cardRarity === "uncommon")).toHaveLength(1);
  });

  it("deals a common icon", () => {
    const icons = deal(APPROVED).filter(({ key }) => STARTER_CARS.icon.includes(key));
    expect(icons.map(({ cardRarity }) => cardRarity)).toEqual(["common"]);
  });

  it.each(BATTLE_STATS)("deals a car for %s", (stat) => {
    expect(deal(APPROVED).filter(({ key }) => STARTER_CARS[stat].includes(key))).toHaveLength(1);
  });

  it("prefers approved cars to others", () => {
    expect(deal([...OTHERS, ...APPROVED]).filter(({ id }) => id.startsWith("other"))).toEqual([]);
  });

  it("never deals a car the player has", () => {
    const [first] = STARTER_CARS.icon;
    expect(deal(APPROVED, [first]).map(({ id }) => id)).not.toContain(first);
  });

  it("fills a stat with another car that is best at it when none on the list can be dealt", () => {
    const cars = [...OTHERS, ...APPROVED.filter(({ key }) => !STARTER_CARS.weightKg.includes(key))];
    expect(deal(cars).filter(({ id }) => id.startsWith("other")).map(({ id }) => id)).toEqual(["other-common-weightKg"]);
  });

  it("deals nothing when a place can't be filled", () => {
    expect(dealStarterCars(APPROVED.slice(0, 5), [])).toBeNull();
  });

  it("deals the same pack for the same random source", () => {
    expect(deal(APPROVED)).toEqual(deal(APPROVED));
  });
});
