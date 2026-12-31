// Tests for the play button's wording and the game it starts, one case per row of the handoff table.
import { describe, it, expect } from "vitest";
import { GameMode } from "./constants";
import { getChallenge, shortLabel, type ChallengeInput } from "./leaderboard-challenge";

const ALL = [GameMode.Daily, GameMode.Easy, GameMode.Standard, GameMode.Hardcore, GameMode.TimeAttack, GameMode.HigherLower];

function input(over: Partial<ChallengeInput> = {}): ChallengeInput {
  return { board: GameMode.Easy, period: "day", entries: [], you: null, dailyStatus: "open", enabledModes: ALL, ...over };
}

const topOnly = (score = 22350, name = "SundayDriver") => [{ name, score, isYou: false }];

describe("getChallenge — a mode board", () => {
  it("dares the player to set the first score when nobody has played", () => {
    expect(getChallenge(input({ entries: [] })).title).toBe("Set the high score");
  });

  it("offers to play that mode when nobody has played", () => {
    expect(getChallenge(input({ board: GameMode.Hardcore, entries: [] })).label).toBe("Play Hardcore");
  });

  it("names the score to beat when the player is on the board", () => {
    const you = { place: 6, score: 22040, isTied: false, toPass: { name: "DieselDana", gap: 310 } };
    expect(getChallenge(input({ entries: topOnly(), you })).title).toBe("Beat 22,350");
  });

  it("says how far behind the next player the player is", () => {
    const you = { place: 6, score: 22040, isTied: false, toPass: { name: "DieselDana", gap: 310 } };
    expect(getChallenge(input({ entries: topOnly(), you })).text).toContain("310 points behind DieselDana");
  });

  it("tells a player with no score they are not on the board", () => {
    expect(getChallenge(input({ entries: topOnly(), you: null })).text).toContain("not on the board");
  });

  it("invites the leader to beat their own score", () => {
    const you = { place: 1, score: 22690, isTied: false, toPass: null };
    expect(getChallenge(input({ entries: topOnly(22690), you })).label).toBe("Beat your own score");
  });

  it("nudges a tied leader to break the tie", () => {
    const you = { place: 1, score: 22690, isTied: true, toPass: null };
    expect(getChallenge(input({ entries: topOnly(22690), you })).title).toBe("You share the high score");
  });

  it("counts a single car for a tied Time Attack leader", () => {
    const you = { place: 1, score: 20, isTied: true, toPass: null };
    expect(getChallenge(input({ board: GameMode.TimeAttack, entries: topOnly(20), you })).text).toContain("One more car");
  });

  it("shows the target in cars for Time Attack", () => {
    expect(getChallenge(input({ board: GameMode.TimeAttack, entries: topOnly(20), you: null })).title).toBe("Beat 20 cars");
  });

  it("shows the target as a streak for Higher or Lower", () => {
    expect(getChallenge(input({ board: GameMode.HigherLower, entries: topOnly(19), you: null })).title).toBe("Beat 19 in a row");
  });
});

describe("getChallenge — the daily board", () => {
  it("offers today's daily when it has not been played", () => {
    expect(getChallenge(input({ board: GameMode.Daily, entries: topOnly(13180), dailyStatus: "open" })).label).toBe("Play today’s daily");
  });

  it("sends the player to choose their cards once the daily is played", () => {
    const c = getChallenge(input({ board: GameMode.Daily, dailyStatus: "waiting" }));
    expect(c).toMatchObject({ title: "Your cards are waiting", mode: "cards", label: "Choose your cards" });
  });

  it("suggests a warm-up once the cards are chosen", () => {
    const c = getChallenge(input({ board: GameMode.Daily, dailyStatus: "done" }));
    expect(c).toMatchObject({ label: "Warm up in Rookie", isQuiet: true, countdown: true, mode: GameMode.Easy });
  });

  it("adds today's score on the weekly daily board", () => {
    expect(getChallenge(input({ board: GameMode.Daily, period: "week", entries: topOnly(40000) })).title).toBe("Add today’s score");
  });

  it("dares the player to set the first daily score", () => {
    expect(getChallenge(input({ board: GameMode.Daily, entries: [] })).text).toContain("You get one try");
  });
});

describe("shortLabel", () => {
  it("shortens the choose-cards button", () => {
    expect(shortLabel({ title: "", text: "", label: "", mode: "cards" }, false, GameMode.Daily)).toBe("Choose cards");
  });

  it("shortens a quiet warm-up button", () => {
    expect(shortLabel({ title: "", text: "", label: "", mode: GameMode.Easy, isQuiet: true }, false, GameMode.Daily)).toBe("Warm up");
  });

  it("says play again on a mode board where the player has a score", () => {
    expect(shortLabel({ title: "", text: "", label: "", mode: GameMode.Easy }, true, GameMode.Easy)).toBe("Play again");
  });

  it("names the daily on the daily board", () => {
    expect(shortLabel({ title: "", text: "", label: "", mode: GameMode.Daily }, false, GameMode.Daily)).toBe("Play daily");
  });
});
