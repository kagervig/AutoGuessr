// The rules of card battle: who wins a round, which rival a card meets, and which cards make a good hand.
import { BATTLE_STATS, type BattleStatKey } from "./battle-stats";
import { shuffle } from "./game";

/** One card for each round. */
export const HAND_SIZE = 5;
export const WINS_NEEDED = 4;
/** A rival is the most similar of this many random cars. More makes rivals harder to beat. */
export const RIVAL_POOL_SIZE = 60;
const MIDDLE_RANK = 0.5;

export const BATTLE_MODES = ["easy", "blind"] as const;
export type BattleMode = (typeof BATTLE_MODES)[number];
export const BATTLE_CALLS = ["higher", "lower"] as const;
export type BattleCall = (typeof BATTLE_CALLS)[number];
export type RoundResult = "win" | "lose" | "draw";

/** A car's numbers, as CarStats has them. Every photo of the car shares its id. */
export interface BattleCar extends Record<BattleStatKey, number> {
  id: string;
  /** Where each stat ranks among all cars, 0 to 1, in the order of BATTLE_STATS. */
  ranks: number[];
}

export interface BestStat {
  stat: BattleStatKey;
  call: BattleCall;
  /** How far the stat ranks from the middle, 0 to 0.5. */
  strength: number;
}

/** Each stat works once a match. An electric car has no engine size to play. */
export function canPlay(car: BattleCar, stat: BattleStatKey, usedStats: readonly BattleStatKey[]): boolean {
  return !usedStats.includes(stat) && !(stat === "engineCc" && car.engineCc === 0);
}

/** The player calls whether their own number is higher or lower than the rival's. */
export function judgeRound(car: BattleCar, rival: BattleCar, stat: BattleStatKey, call: BattleCall): RoundResult {
  if (car[stat] === rival[stat]) return "draw";
  return car[stat] > rival[stat] === (call === "higher") ? "win" : "lose";
}

export function isMatchWon(results: readonly RoundResult[]): boolean {
  return results.filter((result) => result === "win").length >= WINS_NEEDED;
}

/**
 * Picks a rival a bit like the player's car. Against any random car, one with an extreme stat would nearly always win.
 *
 * @param excludedIds - The cars in the hand, and the rivals already met in this match.
 */
export function chooseRival<T extends BattleCar>(
  car: BattleCar, candidates: readonly T[], excludedIds: readonly string[], random: () => number = Math.random,
): T | null {
  const excluded = new Set([car.id, ...excludedIds]);
  const allowed = candidates.filter(({ id }) => !excluded.has(id));
  let closest: T | null = null;
  let closestDistance = Infinity;
  for (const rival of shuffle(allowed, random).slice(0, RIVAL_POOL_SIZE)) {
    const distance = getDistance(car, rival);
    if (distance < closestDistance) [closest, closestDistance] = [rival, distance];
  }
  return closest;
}

function getDistance(a: BattleCar, b: BattleCar): number {
  return Math.hypot(...a.ranks.map((rank, i) => rank - b.ranks[i]));
}

/** The stat that ranks furthest from the middle, or null when the card has none left to play. */
export function getBestStat(car: BattleCar, usedStats: readonly BattleStatKey[] = []): BestStat | null {
  let best: BestStat | null = null;
  BATTLE_STATS.forEach((stat, i) => {
    if (!canPlay(car, stat, usedStats)) return;
    const strength = Math.abs(car.ranks[i] - MIDDLE_RANK);
    if (best && strength <= best.strength) return;
    best = { stat, call: car.ranks[i] >= MIDDLE_RANK ? "higher" : "lower", strength };
  });
  return best;
}

/** Fills a hand with different cars whose best stats differ, because each stat works once. */
export function pickHand<T extends BattleCar>(cars: readonly T[]): T[] {
  const left = new Map(cars.map((car) => [car.id, car]));
  const hand: T[] = [];
  const usedStats: BattleStatKey[] = [];
  while (hand.length < HAND_SIZE) {
    let next: { car: T; best: BestStat } | null = null;
    for (const car of left.values()) {
      const best = getBestStat(car, usedStats);
      if (best && (!next || best.strength > next.best.strength)) next = { car, best };
    }
    if (!next) break;
    hand.push(next.car);
    usedStats.push(next.best.stat);
    left.delete(next.car.id);
  }
  return hand;
}
