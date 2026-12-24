// The settings for each game mode, gathered here so they can be tuned in one place.
import { GameMode } from "./constants";

type AnswerType = "choice" | "typed" | "typed_with_year";

interface ModeConfig {
  /** Per round. Null means no limit. */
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
    timeLimitMs: 15_000,
    multiplier: 2.0,
    answerType: "typed_with_year",
    hasSpeedPoints: true,
    hasLeaderboard: true,
  },
  [GameMode.Practice]: {
    timeLimitMs: null,
    multiplier: 0,
    answerType: "choice",
    hasSpeedPoints: false,
    hasLeaderboard: false,
  },
} satisfies Record<GameMode, ModeConfig>;

/** Used to score a round whose mode has no limit of its own. */
export const DEFAULT_TIME_LIMIT_MS = 30_000;

export function getAnswerType(mode: string): AnswerType | null {
  return MODE_CONFIG[mode as GameMode]?.answerType ?? null;
}

export function needsYear(mode: string): boolean {
  return getAnswerType(mode) === "typed_with_year";
}
