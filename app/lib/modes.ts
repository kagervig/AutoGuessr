// Names and rules for each game mode in the form players see them.
import { GameMode, MODES } from "./constants";
import { HARDCORE_MAX_MULTIPLIER, MODE_MULTIPLIERS, TIME_LIMITS } from "./game";

export function getModeLabel(mode: string): string {
  return MODES.find((m) => m.id === mode)?.label ?? mode;
}

/** Modes whose scores are ranked against other players on the leaderboard. */
export const LEADERBOARD_MODES: GameMode[] = [
  GameMode.Easy,
  GameMode.Custom,
  GameMode.Standard,
  GameMode.Hardcore,
  GameMode.TimeAttack,
];

function formatFactor(multiplier: number): string {
  return `×${multiplier.toFixed(1)}`;
}

export function getMultiplierLabel(mode: GameMode): string {
  if (mode === GameMode.Practice) return "×0 (always 0 pts)";
  const base = formatFactor(MODE_MULTIPLIERS[mode]);
  return mode === GameMode.Hardcore ? `${base}–${formatFactor(HARDCORE_MAX_MULTIPLIER)}` : base;
}

/** Null when rounds in this mode have no limit. */
export function getTimeLimitSeconds(mode: GameMode): number | null {
  const limitMs = TIME_LIMITS[mode];
  return limitMs === null ? null : limitMs / 1000;
}
