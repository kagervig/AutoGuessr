// Feature flag registry — pure constants/types safe to import from client and server.
// Server-side helpers (DB access) live in feature-flags-server.ts.
import { GameMode } from "@/app/lib/constants";
import { REVEAL_TYPES, type RevealTypeId } from "@/app/lib/reveal-types";

export const FEATURE_FLAG_KEY = {
  ModeEasy: "mode_easy",
  ModeStandard: "mode_standard",
  ModeHardcore: "mode_hardcore",
  ModeTimeAttack: "mode_time_attack",
  ModeCustom: "mode_custom",
  ModePractice: "mode_practice",
  ModeHigherLower: "mode_higher_lower",
  ModeDecade: "mode_decade",
  DailyChallenge: "daily_challenge",
  CarOfTheDay: "car_of_the_day",
  ImageReporting: "image_reporting",
} as const;
type RevealFlagKey = `reveal_${RevealTypeId}`;
export type FeatureFlagKey = (typeof FEATURE_FLAG_KEY)[keyof typeof FEATURE_FLAG_KEY] | RevealFlagKey;

export function getRevealFlagKey(id: RevealTypeId): RevealFlagKey {
  return `reveal_${id}`;
}

export interface FeatureFlagDefinition {
  key: FeatureFlagKey;
  label: string;
  description: string;
  group: "Game Modes" | "Hardcore Reveals" | "Daily Features" | "Admin Tools";
  /** Stays off until an admin turns it on. Other flags start on. */
  isOffByDefault?: true;
}

export const FEATURE_FLAGS: FeatureFlagDefinition[] = [
  { key: FEATURE_FLAG_KEY.ModeEasy,       label: "Rookie",       description: "Multiple-choice game mode.",                 group: "Game Modes" },
  { key: FEATURE_FLAG_KEY.ModeStandard,   label: "Standard",     description: "Type the make, model, and year.",             group: "Game Modes" },
  { key: FEATURE_FLAG_KEY.ModeHardcore,   label: "Hardcore",     description: "Standard rules with heavily obscured images.", group: "Game Modes" },
  { key: FEATURE_FLAG_KEY.ModeTimeAttack, label: "Time Attack",  description: "As many cars as possible in 30 seconds.",         group: "Game Modes" },
  { key: FEATURE_FLAG_KEY.ModeCustom,     label: "Custom",       description: "User-filtered car collections.",               group: "Game Modes" },
  { key: FEATURE_FLAG_KEY.ModePractice,   label: "Garage",       description: "Practice mode with no leaderboard.",           group: "Game Modes" },
  { key: FEATURE_FLAG_KEY.ModeHigherLower, label: "Higher or Lower", description: "Pick the older of two cars.", group: "Game Modes", isOffByDefault: true },
  { key: FEATURE_FLAG_KEY.ModeDecade, label: "Decade", description: "Standard rules with cars from one decade.", group: "Game Modes", isOffByDefault: true },
  ...REVEAL_TYPES.map(({ id, label, description, isOffByDefault }): FeatureFlagDefinition => ({
    key: getRevealFlagKey(id),
    label,
    description,
    group: "Hardcore Reveals",
    isOffByDefault,
  })),
  { key: FEATURE_FLAG_KEY.DailyChallenge, label: "Daily Challenge", description: "One challenge every day.",                  group: "Daily Features" },
  { key: FEATURE_FLAG_KEY.CarOfTheDay,    label: "Car of the Day",  description: "Identify the featured car for a bonus.",     group: "Daily Features" },
  { key: FEATURE_FLAG_KEY.ImageReporting, label: "Image Reporting", description: "Enable users to report image problems.",     group: "Admin Tools" },
];

export const GAME_MODE_FLAG: Record<GameMode, FeatureFlagKey> = {
  [GameMode.Daily]:      FEATURE_FLAG_KEY.DailyChallenge,
  [GameMode.Easy]:       FEATURE_FLAG_KEY.ModeEasy,
  [GameMode.Standard]:   FEATURE_FLAG_KEY.ModeStandard,
  [GameMode.Hardcore]:   FEATURE_FLAG_KEY.ModeHardcore,
  [GameMode.TimeAttack]: FEATURE_FLAG_KEY.ModeTimeAttack,
  [GameMode.Custom]:     FEATURE_FLAG_KEY.ModeCustom,
  [GameMode.Practice]:   FEATURE_FLAG_KEY.ModePractice,
  [GameMode.HigherLower]: FEATURE_FLAG_KEY.ModeHigherLower,
  [GameMode.Decade]:     FEATURE_FLAG_KEY.ModeDecade,
};

export type FeatureFlagMap = Record<FeatureFlagKey, boolean>;

export function isOnByDefault(key: FeatureFlagKey): boolean {
  return !FEATURE_FLAGS.find((f) => f.key === key)?.isOffByDefault;
}

const KNOWN_KEYS = new Set<string>(FEATURE_FLAGS.map((f) => f.key));

export function isKnownFeatureFlagKey(key: string): key is FeatureFlagKey {
  return KNOWN_KEYS.has(key);
}
