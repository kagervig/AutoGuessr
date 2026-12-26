// The settings for each game mode, gathered here so they can be tuned in one place.
import { GameMode } from "./constants";

type AnswerType = "choice" | "typed" | "typed_with_year" | "pair";

interface ModeConfig {
  /** Per round, or for the whole game in Time Attack. Null means no limit. */
  timeLimitMs: number | null;
  /** Hardcore multiplies by HARDCORE_REVEAL instead. */
  multiplier: number;
  answerType: AnswerType;
  /** Whether a fast answer earns up to 100 extra points before the multiplier. */
  hasSpeedPoints: boolean;
  hasLeaderboard: boolean;
}

export const MODE_CONFIG = {
  [GameMode.Daily]: {
    timeLimitMs: 30_000,
    multiplier: 1.7,
    answerType: "choice",
    hasSpeedPoints: true,
    hasLeaderboard: false,
  },
  [GameMode.Easy]: {
    timeLimitMs: 15_000,
    multiplier: 1.0,
    answerType: "choice",
    hasSpeedPoints: true,
    hasLeaderboard: true,
  },
  [GameMode.Custom]: {
    timeLimitMs: 30_000,
    multiplier: 1.0,
    answerType: "typed",
    hasSpeedPoints: true,
    hasLeaderboard: true,
  },
  [GameMode.Standard]: {
    timeLimitMs: 30_000,
    multiplier: 1.7,
    answerType: "typed_with_year",
    hasSpeedPoints: true,
    hasLeaderboard: true,
  },
  [GameMode.Hardcore]: {
    timeLimitMs: 45_000,
    multiplier: 1.0,
    answerType: "typed_with_year",
    hasSpeedPoints: true,
    hasLeaderboard: true,
  },
  [GameMode.TimeAttack]: {
    timeLimitMs: 30_000,
    multiplier: 1.0,
    answerType: "choice",
    hasSpeedPoints: false,
    hasLeaderboard: true,
  },
  [GameMode.Practice]: {
    timeLimitMs: null,
    multiplier: 0,
    answerType: "choice",
    hasSpeedPoints: false,
    hasLeaderboard: false,
  },
  [GameMode.HigherLower]: {
    timeLimitMs: 15_000,
    multiplier: 1.0,
    answerType: "pair",
    hasSpeedPoints: false,
    hasLeaderboard: true,
  },
  [GameMode.Decade]: {
    timeLimitMs: 30_000,
    multiplier: 1.7,
    answerType: "typed_with_year",
    hasSpeedPoints: true,
    hasLeaderboard: true,
  },
} satisfies Record<GameMode, ModeConfig>;

export const HIGHER_LOWER = {
  /** A right answer earns this times the current streak. */
  pointsPerStreak: 100,
  minYearGap: 3,
  /** The longest possible game. */
  maxPairs: 50,
  /** The streak that counts as a perfect score for grades and the score gauge. */
  topGradeStreak: 10,
};

export const TIME_ATTACK = {
  pointsPerCorrect: 1,
  /** More cars than anyone can answer before time runs out. */
  maxCars: 60,
  /** The score that counts as perfect for grades and the score gauge. */
  topGradeScore: 15,
  /** Taps sooner than this after a car appears are ignored, so a double tap can't answer two cars. */
  minAnswerMs: 250,
  /** How many upcoming photos to load early. */
  preloadCount: 5,
};

/** Used to score a round whose mode has no limit of its own. */
export const DEFAULT_TIME_LIMIT_MS = 30_000;

export function getAnswerType(mode: string): AnswerType | null {
  return MODE_CONFIG[mode as GameMode]?.answerType ?? null;
}

export function needsYear(mode: string): boolean {
  return getAnswerType(mode) === "typed_with_year";
}

export type RevealVariant = "mosaic" | "tiles";

/** Hardcore's image clears in equal steps. Both variants share them, so their scores compare fairly. */
export const HARDCORE_REVEAL = {
  stepCount: 7,
  stepMs: 6_000,
  /** Multiplier for guessing during the first step; it falls evenly to the minimum at the last. */
  maxMultiplier: 4.0,
  minMultiplier: 1.0,
};

/** Blocks across the image at each step. The last step shows the untouched image. */
export const MOSAIC_COLUMNS = [12, 16, 22, 32, 48, 80, null];

export const TILE_REVEAL = {
  columns: 4,
  rows: 3,
  /** Tiles showing at each step. The last step shows them all. */
  openTiles: [3, 4, 5, 6, 8, 10, 12],
  /** Tiles whose brightness varies less than this (0-127) are plain floor, wall or sky. */
  minDetail: 12,
  /** Tiles darker than this on average (0-255) are mostly black. */
  minBrightness: 28,
  /** How much a corner tile's score drops compared with the centre, from 0 to 1. */
  centreBias: 0.7,
};
