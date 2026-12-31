// What the Rule Pack popup says about each mode. Times and multipliers come from the game's own settings.
import { DAILY_RARE_FIND_BONUS, GameMode } from "./constants";
import { HARDCORE_REVEAL, HIGHER_LOWER, TIME_ATTACK } from "./mode-config";
import { getMultiplierLabel, getTimeLimitSeconds } from "./modes";

export interface ModeRules {
  /** The three things to know before starting, in order. */
  steps: string[];
  points: { label: string; value: string }[];
  tip: string;
  /** What the player gets out of it. */
  reward: { title: string; text: string };
}

// NOTE: scoreRound and proLevelBonus in game.ts hold these amounts. mode-rules.test.ts fails if the two drift apart.
export const ROUND_POINTS = { make: 300, model: 400, year: 200, speed: 100, trickyPhoto: 1000 } as const;

const FAST_ANSWER = { label: "Fast answer", value: `up to +${ROUND_POINTS.speed}` };
const TRICKY_PHOTOS = { label: "Tricky photos", value: `up to +${formatNumber(ROUND_POINTS.trickyPhoto)}` };
// A multiple-choice answer is all or nothing, so make and model are never scored apart.
const RIGHT_CAR = { label: "Right car", value: `+${ROUND_POINTS.make + ROUND_POINTS.model}` };
const TYPED_ANSWER = [
  { label: "Right make", value: `+${ROUND_POINTS.make}` },
  { label: "Right model", value: `+${ROUND_POINTS.model}` },
  { label: "Close on the year", value: `up to +${ROUND_POINTS.year}` },
  FAST_ANSWER,
];
const LEADERBOARD_GAME = { title: "Top scores", text: "Your best game goes on the leaderboard." };

export const MODE_RULES: Record<GameMode, ModeRules> = {
  [GameMode.Daily]: {
    steps: ["Pick the right car from four", `${getTimeLimitSeconds(GameMode.Daily)} seconds a car`, "One try a day"],
    points: [
      RIGHT_CAR,
      FAST_ANSWER,
      { label: "Daily multiplier", value: getMultiplierLabel(GameMode.Daily) },
      { label: "Special cars", value: `+${formatNumber(DAILY_RARE_FIND_BONUS)}` },
    ],
    tip: "Equal scores are ranked by time left, so a quick answer can win you the day.",
    reward: { title: "Your deck", text: "Keep two of the cars you get right for your deck." },
  },
  [GameMode.Easy]: {
    steps: ["Pick the right car from four", `${getTimeLimitSeconds(GameMode.Easy)} seconds a car`, "Play as often as you like"],
    points: [RIGHT_CAR, FAST_ANSWER, { label: "Rookie multiplier", value: getMultiplierLabel(GameMode.Easy) }, TRICKY_PHOTOS],
    tip: "Look for the badge first. It’s usually the quickest giveaway.",
    reward: LEADERBOARD_GAME,
  },
  [GameMode.Standard]: {
    steps: ["Type the make, model and year", `${getTimeLimitSeconds(GameMode.Standard)} seconds a car`, "Suggestions appear as you type"],
    points: [...TYPED_ANSWER, { label: "Standard multiplier", value: getMultiplierLabel(GameMode.Standard) }, TRICKY_PHOTOS],
    tip: "Always put a year in. Two years out still earns 120.",
    reward: LEADERBOARD_GAME,
  },
  [GameMode.Hardcore]: {
    steps: ["The photo slowly clears", "Type the make, model and year", `${getTimeLimitSeconds(GameMode.Hardcore)} seconds a car`],
    points: [...TYPED_ANSWER, { label: "Early multiplier", value: `up to ×${HARDCORE_REVEAL.maxMultiplier.toFixed(1)}` }, TRICKY_PHOTOS],
    tip: "Answer before the photo first changes and you get the full ×4.0.",
    reward: LEADERBOARD_GAME,
  },
  [GameMode.TimeAttack]: {
    steps: [`${getTimeLimitSeconds(GameMode.TimeAttack)} seconds for the whole game`, "Pick the right car from four", "Wrong answers cost nothing"],
    points: [
      { label: "Right car", value: `+${TIME_ATTACK.pointsPerCorrect}` },
      { label: "Wrong car", value: "no penalty" },
    ],
    tip: "Not sure? Guess and move on. The seconds are worth more than the miss.",
    reward: { title: "Top scores", text: "Your best run goes on the leaderboard." },
  },
  [GameMode.HigherLower]: {
    steps: ["Tap the older car", `${getTimeLimitSeconds(GameMode.HigherLower)} seconds a pair`, "One miss ends the game"],
    points: [
      { label: "First right pick", value: `+${HIGHER_LOWER.pointsPerStreak}` },
      { label: "Second in a row", value: `+${HIGHER_LOWER.pointsPerStreak * 2}` },
      { label: "Third in a row", value: `+${HIGHER_LOWER.pointsPerStreak * 3}` },
      { label: "Each one after", value: `+${HIGHER_LOWER.pointsPerStreak} more` },
    ],
    tip: `The two cars are always at least ${HIGHER_LOWER.minYearGap} years apart.`,
    reward: { title: "Top scores", text: "Your longest streak goes on the leaderboard." },
  },
};

/** A daily from the calendar: it can't be replayed either, but it gives no cards. */
export const PAST_DAILY_RULES: ModeRules = {
  ...MODE_RULES[GameMode.Daily],
  steps: [...MODE_RULES[GameMode.Daily].steps.slice(0, 2), "One try per challenge"],
  reward: { title: "From the archive", text: "Past dailies don\u2019t add cards. Today\u2019s daily does." },
};

function formatNumber(value: number): string {
  return value.toLocaleString("en-CA");
}
