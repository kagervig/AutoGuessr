// The words the battle screens share.
import { type BattleCall, type BattleMode, HAND_SIZE, type RoundResult, WINS_NEEDED } from "@/app/lib/battle-rules";
import { type BattleStatKey, formatStat, NEVER_REACHES_100, STAT_TEXT } from "@/app/lib/battle-stats";
import type { PlayedRound } from "@/app/lib/battle-match";

export const MODE_TEXT: Record<BattleMode, { name: string; description: string }> = {
  easy: { name: "Easy", description: "You see a photo of the car you're up against, but not its name." },
  blind: { name: "Blind", description: "The rival's card stays face down until you've made your call." },
};

export const RESULT_TEXT: Record<RoundResult, { short: string; verdict: string }> = {
  win: { short: "Won", verdict: "You win the round" },
  lose: { short: "Lost", verdict: "You lose the round" },
  draw: { short: "Tied", verdict: "Dead heat" },
};

/** The words of STAT_TEXT that don't fit before "than 72% of all cars". */
const TO_100: Record<BattleCall, string> = { higher: "slower to 100", lower: "quicker to 100" };

function capitalize(words: string): string {
  return `${words[0].toUpperCase()}${words.slice(1)}`;
}

/** What a call's button says, such as "Heavier", or just "Higher" before a stat is picked. */
export function nameCall(stat: BattleStatKey | null, call: BattleCall): string {
  return capitalize(stat ? STAT_TEXT[stat][call] : call);
}

/** Such as "Heavier than 96% of all cars". `rank` runs from 0 to 1. */
export function describeRank(stat: BattleStatKey, rank: number): string {
  const percent = Math.round(rank * 100);
  const call = percent >= 50 ? "higher" : "lower";
  const words = (stat === "zeroTo100" ? TO_100 : STAT_TEXT[stat])[call];
  return `${capitalize(words)} than ${call === "higher" ? percent : 100 - percent}% of all cars`;
}

/** What the next round means for the match. */
export function describeStakes(results: readonly RoundResult[]): string {
  const left = HAND_SIZE - results.length;
  const needed = WINS_NEEDED - results.filter((result) => result === "win").length;
  if (needed <= 0) return "Match won. Go for the clean sweep.";
  if (needed > left) return "The match is gone, but every round won still earns XP.";
  if (needed === left) return needed === 1 ? "Win this one and the match is yours." : `You need all ${needed} that are left.`;
  return needed === 1 ? "One more win takes the match." : `${needed} more wins take the match.`;
}

/** Why a round went the way it did, such as "You called heavier. Your Ranger is heavier, by 50 kg." */
export function explainRound({ stat, call, rival }: PlayedRound, model: string, value: number): string {
  const called = `You called ${STAT_TEXT[stat][call]}.`;
  if (value === rival.value) return `${called} The numbers are the same, so nobody wins.`;
  if (value === NEVER_REACHES_100 && stat === "zeroTo100") return `${called} Your ${model} never gets to 100.`;
  if (rival.value === NEVER_REACHES_100 && stat === "zeroTo100") return `${called} The ${rival.card.vehicle.model} never gets to 100.`;
  // Tenths of a second would otherwise come out as 1.2000000000000002.
  const gap = Math.round(Math.abs(value - rival.value) * 10) / 10;
  return `${called} Your ${model} is ${STAT_TEXT[stat][value > rival.value ? "higher" : "lower"]}, by ${formatStat(stat, gap)}.`;
}
