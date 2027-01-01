// The six stats on a card. A car's ranks are saved in this order, so changing it means importing the stats again.
export const BATTLE_STATS = [
  "powerHp",
  "topSpeedKmh",
  "zeroTo100",
  "weightKg",
  "marketValueUsd",
  "numberBuilt",
] as const;
export type BattleStatKey = (typeof BATTLE_STATS)[number];

export type CardStats = Record<BattleStatKey, number>;

/** Picks the stats out of a saved car. */
export function toCardStats(car: CardStats): CardStats {
  return Object.fromEntries(BATTLE_STATS.map((stat) => [stat, car[stat]])) as CardStats;
}

/** What the stats file has for a car that can't get to 100 km/h, so it counts as the slowest. */
export const NEVER_REACHES_100 = 999;

interface StatText {
  name: string;
  /** What calling the player's own car higher, or lower, says about it. */
  higher: string;
  lower: string;
}

export const STAT_TEXT: Record<BattleStatKey, StatText> = {
  powerHp: { name: "Power", higher: "more powerful", lower: "less powerful" },
  topSpeedKmh: { name: "Top speed", higher: "faster", lower: "slower" },
  zeroTo100: { name: "0 to 100 km/h", higher: "takes longer", lower: "gets there first" },
  weightKg: { name: "Weight", higher: "heavier", lower: "lighter" },
  marketValueUsd: { name: "Market value", higher: "worth more", lower: "worth less" },
  numberBuilt: { name: "Number built", higher: "more common", lower: "rarer" },
};

/** Writes a stat as the card shows it, such as "330 hp". */
export function formatStat(stat: BattleStatKey, value: number): string {
  const number = value.toLocaleString("en-CA");
  switch (stat) {
    case "powerHp": return `${number} hp`;
    case "topSpeedKmh": return `${number} km/h`;
    case "zeroTo100": return value === NEVER_REACHES_100 ? "Never" : `${number} s`;
    case "weightKg": return `${number} kg`;
    case "marketValueUsd": return `US$${number}`;
    case "numberBuilt": return number;
  }
}
