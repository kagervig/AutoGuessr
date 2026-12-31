// The play button under each board: what its headline and label say, and which game it starts.
// Ported from the podium prototype's getChallenge(); the Overall board is not part of this build.
import { GameMode } from "@/app/lib/constants";
import { getModeLabel } from "@/app/lib/modes";
import { formatAmount, unitLabel, type BoardId, type BoardPeriod } from "@/app/lib/leaderboard";

export type DailyStatus = "open" | "waiting" | "done";

interface ChallengeEntry {
  name: string;
  score: number;
  isYou: boolean;
}

interface ChallengeYou {
  place: number;
  score: number;
  isTied: boolean;
  toPass: { name: string; gap: number } | null;
}

export interface ChallengeInput {
  board: BoardId;
  period: BoardPeriod;
  entries: ChallengeEntry[];
  you: ChallengeYou | null;
  /** Where the player stands with today's daily; only read for the daily board. */
  dailyStatus: DailyStatus;
  /** Modes switched on, so a warm-up suggestion never points at a disabled mode. */
  enabledModes: BoardId[];
}

export interface Challenge {
  title: string;
  text: string;
  label: string;
  /** The game to start, or "cards" to choose today's daily cards. */
  mode: BoardId | "cards";
  isQuiet?: boolean;
  countdown?: boolean;
}

const SPAN: Record<BoardPeriod, string> = { day: "today", week: "this week", alltime: "yet" };
const ONE_MORE: Partial<Record<BoardId, string>> = {
  [GameMode.TimeAttack]: "car",
  [GameMode.HigherLower]: "right answer",
};

function num(n: number): string {
  return n.toLocaleString("en-CA");
}

/** The headline score to beat. Points boards show the bare number; cars and streaks name their unit. */
function beatTarget(board: BoardId, score: number): string {
  const suffix = board === GameMode.TimeAttack ? " cars" : board === GameMode.HigherLower ? " in a row" : "";
  return `Beat ${num(score)}${suffix}`;
}

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export function getChallenge(input: ChallengeInput): Challenge {
  const { board, period, entries, you } = input;
  const top = entries[0];
  const name = getModeLabel(board);
  const holder = top ? `${top.name} holds the high score.` : "";
  const behind = you?.toPass ? `You’re ${ordinal(you.place)}, ${formatAmount(board, you.toPass.gap)} behind ${you.toPass.name}.` : "";

  if (board === GameMode.Daily) return dailyChallenge(input, top, behind);

  if (!top) return { title: "Set the high score", text: `Nobody has a ${name} score ${SPAN[period]}.`, label: `Play ${name}`, mode: board };

  const target = beatTarget(board, top.score);
  if (!you) return { title: target, text: `${holder} You’re not on the board ${SPAN[period]}.`, label: `Play ${name}`, mode: board };
  if (you.place === 1 && you.isTied) {
    return { title: "You share the high score", text: `One more ${ONE_MORE[board] ?? "point"} makes it yours alone.`, label: "Play again", mode: board };
  }
  if (you.place === 1) {
    return { title: "You hold the high score", text: `${num(you.score)} ${unitLabel(board)}. The only one left to beat is you.`, label: "Beat your own score", mode: board };
  }
  return { title: target, text: `${holder} ${behind}`.trim(), label: "Play again", mode: board };
}

/** The daily gives one try a day, so once it's played there is nothing to play again until tomorrow. */
function dailyChallenge({ period, you, dailyStatus, enabledModes }: ChallengeInput, top: ChallengeEntry | undefined, behind: string): Challenge {
  if (dailyStatus === "waiting") {
    return { title: "Your cards are waiting", text: `You’ve had today’s try. ${behind}`.trim(), label: "Choose your cards", mode: "cards" };
  }
  if (dailyStatus === "done") {
    const warm = [GameMode.Easy, GameMode.TimeAttack].find((m) => enabledModes.includes(m)) ?? enabledModes.find((m) => m !== GameMode.Daily);
    const held = you?.place === 1;
    return {
      title: held ? "You hold the high score" : "You’ve had today’s try",
      text: behind || (you ? "Come back tomorrow to defend it." : "Today’s try is over. Tomorrow has ten new cars."),
      label: warm ? `Warm up in ${getModeLabel(warm)}` : "Come back tomorrow",
      mode: warm ?? GameMode.Daily,
      isQuiet: true,
      countdown: true,
    };
  }
  if (!top) return { title: "Set the high score", text: `Nobody has played the daily ${SPAN[period]}. You get one try.`, label: "Play today’s daily", mode: GameMode.Daily };
  if (period === "week") {
    const lead = top.isYou ? "You lead" : `${top.name} leads`;
    return { title: "Add today’s score", text: `${lead} with ${num(top.score)}. Each daily you play adds to your week.`, label: "Play today’s daily", mode: GameMode.Daily };
  }
  const holder = top.isYou ? "That’s your own high score." : `${top.name} holds the high score.`;
  return { title: `Beat ${num(top.score)}`, text: `${holder} You get one try, so make it count.`, label: "Play today’s daily", mode: GameMode.Daily };
}

/** The bottom bar is narrow, so its button says it in two or three words. */
export function shortLabel(c: Challenge, hasYou: boolean, board: BoardId): string {
  if (c.mode === "cards") return "Choose cards";
  if (c.isQuiet) return "Warm up";
  if (board !== GameMode.Daily && hasYou) return "Play again";
  return `Play ${c.mode === GameMode.Daily ? "daily" : getModeLabel(c.mode)}`;
}
