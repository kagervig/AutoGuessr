// Names and rules for each game mode in the form players see them.
import { GameMode, MODES, RETIRED_MODES } from "./constants";
import { HARDCORE_REVEAL, MODE_CONFIG, needsYear } from "./mode-config";

export function getModeLabel(mode: string): string {
  return MODES.find((m) => m.id === mode)?.label ?? RETIRED_MODES[mode]?.label ?? mode;
}

/** Modes whose scores are ranked against other players on the leaderboard. */
export const LEADERBOARD_MODES: GameMode[] = Object.values(GameMode).filter((mode) => MODE_CONFIG[mode].hasLeaderboard);

function formatFactor(multiplier: number): string {
  return `×${multiplier.toFixed(1)}`;
}

export function getMultiplierLabel(mode: GameMode): string {
  if (mode === GameMode.TimeAttack) return "1 point per car";
  if (mode === GameMode.HigherLower) return "Grows with your streak";
  const base = formatFactor(MODE_CONFIG[mode].multiplier);
  return mode === GameMode.Hardcore ? `${base}–${formatFactor(HARDCORE_REVEAL.maxMultiplier)}` : base;
}

export function getTimeLimitSeconds(mode: GameMode): number {
  return MODE_CONFIG[mode].timeLimitMs / 1000;
}

/** What a player needs to know before starting, most important first. */
export function getModeRules(mode: GameMode): string[] {
  const seconds = getTimeLimitSeconds(mode);
  if (mode === GameMode.HigherLower) return ["Pick the older car", `${seconds} seconds a pair`, "One miss ends the game"];
  if (mode === GameMode.TimeAttack) return ["Four choices", `${seconds} seconds for the whole game`];
  const answer = needsYear(mode) ? "Type the make, model and year" : "Four choices";
  return [answer, `${seconds} seconds a car`, ...(mode === GameMode.Daily ? ["One try a day"] : [])];
}
