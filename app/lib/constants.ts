export const ROUNDS_PER_GAME = parseInt(process.env.ROUNDS_PER_GAME ?? "10", 10);

export const DAILY_DISCOVERY_BONUS = 1000;
export const DAILY_HARDCORE_BONUS = 1000;
export const DAILY_RARE_FIND_BONUS = 1000;

// Earliest playable daily challenge. Backfill never generates before this, and
// the calendar can't page back past it. YYYY-MM-DD in UTC.
export const DAILY_CHALLENGE_LAUNCH_DATE = process.env.DAILY_CHALLENGE_LAUNCH_DATE ?? "2026-07-05";

export const USERNAME_MAX_LENGTH = 16;
export const USERNAME_HELP = "3 to 16 letters, numbers or underscores";

export const BODY_STYLES = [
  "coupe", "sedan", "convertible", "hatchback", "wagon",
  "suv", "truck", "pickup", "van", "roadster", "targa", "compact", "special_purpose",
] as const;

export const ERAS = ["classic", "retro", "modern", "contemporary"] as const;

export const RARITIES = ["common", "uncommon", "rare", "ultra_rare"] as const;

export const GameMode = {
  Daily: "daily",
  Easy: "easy",
  Standard: "standard",
  Hardcore: "hardcore",
  TimeAttack: "time_attack",
  HigherLower: "higher_lower",
} as const;
export type GameMode = (typeof GameMode)[keyof typeof GameMode];
export const MODES = [
  {
    id: GameMode.Daily,
    label: "Daily Challenge",
    description: "The same cars for everyone. One try a day.",
  },
  {
    id: GameMode.Easy,
    label: "Rookie",
    description: "4 multiple choice answers. Perfect for warming up.",
  },
  {
    id: GameMode.Standard,
    label: "Standard",
    description: "Type the exact make, model, and year.",
  },
  {
    id: GameMode.Hardcore,
    label: "Hardcore",
    description: "Standard rules, but the image starts hidden and slowly clears.",
  },
  {
    id: GameMode.TimeAttack,
    label: "Time Attack",
    description: "Name as many cars as you can in 30 seconds. Multiple choice.",
  },
  {
    id: GameMode.HigherLower,
    label: "Higher or Lower",
    description: "Two cars. Pick the older one, and keep your streak alive.",
  },
] as const;

export type ModeId = GameMode;

/** Modes nobody can start any more. Their saved games keep a name and a top score per round, so old results still open. */
export const RETIRED_MODES: Record<string, { label: string; maxRoundScore: number }> = {
  custom: { label: "Custom", maxRoundScore: 800 },
  practice: { label: "Garage", maxRoundScore: 0 },
  decade: { label: "Decade", maxRoundScore: 1700 },
};

export function eraFromYear(year: number): string {
  if (year < 1970) return "classic";
  if (year < 2000) return "retro";
  if (year < 2015) return "modern";
  return "contemporary";
}
