// The words the battle screens share.
import type { BattleMode, RoundResult } from "@/app/lib/battle-rules";

export const MODE_TEXT: Record<BattleMode, { name: string; description: string }> = {
  easy: { name: "Easy", description: "You see a photo of the car you're up against, but not its name." },
  blind: { name: "Blind", description: "The rival's card stays face down until you've made your call." },
};

export const RESULT_TEXT: Record<RoundResult, { short: string; verdict: string }> = {
  win: { short: "Won", verdict: "You win the round" },
  lose: { short: "Lost", verdict: "You lose the round" },
  draw: { short: "Tied", verdict: "Dead heat" },
};
