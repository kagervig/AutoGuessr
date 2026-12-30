// Tests for which plays a match accepts, and what the browser is told about it.
import { describe, expect, it } from "vitest";
import { checkPlay, type Match, type MatchCard, type SavedRound, toBattleState } from "./battle-match";

const RIVAL_NAME = "Testarossa";

function makeCard(id: string, stats: Partial<MatchCard> = {}): MatchCard {
  return {
    id, powerHp: 100, topSpeedKmh: 180, zeroTo100: 9, weightKg: 1100, engineCc: 1600, marketValueUsd: 9000, numberBuilt: 50_000,
    ranks: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
    card: { vehicle: { make: "Fiat", model: id, year: 1980, countryOfOrigin: "Italy", rarity: "common" }, imageUrl: `/${id}.jpg` },
    ...stats,
  };
}

const RIVAL = makeCard("rival-car", {
  powerHp: 390,
  card: { vehicle: { make: "Ferrari", model: RIVAL_NAME, year: 1987, countryOfOrigin: "Italy", rarity: "rare" }, imageUrl: "/photo-1.jpg" },
});
const OPEN_ROUND: SavedRound = { sequence: 0, rival: RIVAL, rivalImageId: "photo-1", play: null };
const PLAYED_ROUND: SavedRound = { ...OPEN_ROUND, play: { carId: "a", stat: "powerHp", call: "lower", result: "win" } };
const NEXT_ROUND: SavedRound = { sequence: 1, rival: makeCard("next-rival"), rivalImageId: "photo-2", play: null };

function makeMatch(changes: Partial<Match> = {}): Match {
  return {
    id: "battle-1", mode: "easy", isWon: null, isOver: false,
    hand: [..."abcde"].map((id) => makeCard(id)), rounds: [OPEN_ROUND], ...changes,
  };
}

describe("checkPlay", () => {
  const PLAY = { sequence: 0, carId: "a", stat: "powerHp", call: "lower" } as const;
  const playedMatch = makeMatch({ rounds: [PLAYED_ROUND, NEXT_ROUND] });

  it("accepts a card and a stat that haven't been played", () => {
    expect(checkPlay(makeMatch(), PLAY)).toBe("ok");
  });

  it("recognizes the same play sent again", () => {
    expect(checkPlay(playedMatch, PLAY)).toBe("repeated");
  });

  it("recognizes the last play sent again after the match is over", () => {
    expect(checkPlay({ ...playedMatch, isOver: true }, PLAY)).toBe("repeated");
  });

  it.each([
    ["another call", { ...PLAY, call: "higher" }],
    ["another stat", { ...PLAY, stat: "weightKg" }],
    ["another card", { ...PLAY, carId: "b" }],
  ] as const)("refuses %s for a round that has been played", (_, play) => {
    expect(checkPlay(playedMatch, play)).toBe("out_of_step");
  });

  it("refuses a round that hasn't begun", () => {
    expect(checkPlay(makeMatch(), { ...PLAY, sequence: 1 })).toBe("out_of_step");
  });

  it("refuses a match that is over", () => {
    expect(checkPlay(makeMatch({ isOver: true }), PLAY)).toBe("out_of_step");
  });

  it("refuses a card that isn't in the hand", () => {
    expect(checkPlay(makeMatch(), { ...PLAY, carId: "z" })).toBe("not_allowed");
  });

  it("refuses a card that has been played", () => {
    expect(checkPlay(playedMatch, { ...PLAY, sequence: 1, stat: "weightKg" })).toBe("not_allowed");
  });

  it("refuses a stat that has been played on another card", () => {
    expect(checkPlay(playedMatch, { ...PLAY, sequence: 1, carId: "b" })).toBe("not_allowed");
  });

  it("refuses the engine size of an electric car", () => {
    const match = makeMatch({ hand: [makeCard("a", { engineCc: 0 })] });
    expect(checkPlay(match, { ...PLAY, stat: "engineCc" })).toBe("not_allowed");
  });
});

describe("toBattleState", () => {
  it("shows the rival's photo in Easy", () => {
    expect(toBattleState(makeMatch()).rivalPhotoUrl).toBe("/photo-1.jpg");
  });

  it.each([RIVAL_NAME, "Ferrari", "1987", "rival-car", "photo-1\"", "390", "rare\""])("doesn't give away %s in Easy", (secret) => {
    expect(JSON.stringify(toBattleState(makeMatch()))).not.toContain(secret);
  });

  it("shows no photo in Blind, even if a rival were saved", () => {
    expect(toBattleState(makeMatch({ mode: "blind" })).rivalPhotoUrl).toBeNull();
  });

  it.each([RIVAL_NAME, "/photo-1.jpg", "rival-car"])("doesn't give away %s in Blind", (secret) => {
    expect(JSON.stringify(toBattleState(makeMatch({ mode: "blind" })))).not.toContain(secret);
  });

  it("names the rival once the round is played", () => {
    expect(toBattleState(makeMatch({ rounds: [PLAYED_ROUND, NEXT_ROUND] })).rounds[0].rival.card.vehicle.model).toBe(RIVAL_NAME);
  });

  it("gives only the rival's number that was played", () => {
    expect(toBattleState(makeMatch({ rounds: [PLAYED_ROUND] })).rounds[0].rival.value).toBe(390);
  });

  it("keeps the next rival's name back", () => {
    expect(JSON.stringify(toBattleState(makeMatch({ rounds: [PLAYED_ROUND, NEXT_ROUND] })))).not.toContain("\"model\":\"next-rival\"");
  });

  it("marks where each stat ranks in Easy", () => {
    expect(toBattleState(makeMatch()).hand[0].ranks).toHaveLength(7);
  });

  it("gives no such help in Blind", () => {
    expect(toBattleState(makeMatch({ mode: "blind" })).hand[0].ranks).toBeNull();
  });
});
