// The seven stats on a card. A car's ranks are saved in this order, so changing it means importing the stats again.
export const BATTLE_STATS = [
  "powerHp",
  "topSpeedKmh",
  "zeroTo100",
  "weightKg",
  "engineCc",
  "marketValueUsd",
  "numberBuilt",
] as const;
export type BattleStatKey = (typeof BATTLE_STATS)[number];
