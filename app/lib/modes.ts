// Names and rules for each game mode in the form players see them.
import { GameMode, MODES } from "./constants";
import { HARDCORE_MAX_MULTIPLIER } from "./game";
import { MODE_CONFIG } from "./mode-config";

export function getModeLabel(mode: string): string {
  return MODES.find((m) => m.id === mode)?.label ?? mode;
}

/** Modes whose scores are ranked against other players on the leaderboard. */
export const LEADERBOARD_MODES: GameMode[] = Object.values(GameMode).filter((mode) => MODE_CONFIG[mode].hasLeaderboard);

function formatFactor(multiplier: number): string {
  return `×${multiplier.toFixed(1)}`;
}

export function getMultiplierLabel(mode: GameMode): string {
  if (mode === GameMode.Practice) return "×0 (always 0 pts)";
  const base = formatFactor(MODE_CONFIG[mode].multiplier);
  return mode === GameMode.Hardcore ? `${base}–${formatFactor(HARDCORE_MAX_MULTIPLIER)}` : base;
}

/** Null when rounds in this mode have no limit. */
export function getTimeLimitSeconds(mode: GameMode): number | null {
  const limitMs = MODE_CONFIG[mode].timeLimitMs;
  return limitMs === null ? null : limitMs / 1000;
}
