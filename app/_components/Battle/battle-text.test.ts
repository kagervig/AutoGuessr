// Tests for the words that explain a round and the match.
import { describe, expect, it } from "vitest";
import type { PlayedRound } from "@/app/lib/battle-match";
import { describeRank, describeStakes, explainRound, nameCall } from "./battle-text";

const ROUND: PlayedRound = {
  sequence: 0, carId: "A", stat: "powerHp", call: "higher", result: "win",
  rival: {
    card: { vehicle: { make: "AM General", model: "Humvee", year: 1990, countryOfOrigin: "USA", rarity: "common" }, imageUrl: "" },
    imageId: "photo-1", value: 150,
  },
};

describe("describeStakes", () => {
  it("counts the wins still needed", () => {
    expect(describeStakes([])).toBe("4 more wins take the match.");
    expect(describeStakes(["win", "win", "win"])).toBe("One more win takes the match.");
  });

  it("says when every round left has to be won", () => {
    expect(describeStakes(["lose"])).toBe("You need all 4 that are left.");
    expect(describeStakes(["lose", "win", "win", "win"])).toBe("Win this one and the match is yours.");
  });

  it("says when the match can't be won any more", () => {
    expect(describeStakes(["lose", "draw"])).toBe("The match is gone, but every round won still earns XP.");
  });

  it("offers the clean sweep once the match is won", () => {
    expect(describeStakes(["win", "win", "win", "win"])).toBe("Match won. Go for the clean sweep.");
  });
});

describe("describeRank", () => {
  it("compares with the cars on the nearer side", () => {
    expect(describeRank("weightKg", 0.96)).toBe("Heavier than 96% of all cars");
    expect(describeRank("weightKg", 0.04)).toBe("Lighter than 96% of all cars");
  });
});

describe("nameCall", () => {
  it("names the call to suit the stat", () => {
    expect(nameCall("zeroTo100", "lower")).toBe("Faster");
    expect(nameCall("weightKg", "higher")).toBe("Heavier");
  });

  it("says higher or lower before a stat is picked", () => {
    expect(nameCall(null, "lower")).toBe("Lower");
  });
});

describe("explainRound", () => {
  it("says by how much", () => {
    expect(explainRound(ROUND, "Ranger", 200)).toBe("You called more powerful. Your Ranger is more powerful, by 50 hp.");
  });

  it("keeps tenths of a second tidy", () => {
    const round: PlayedRound = { ...ROUND, stat: "zeroTo100", rival: { ...ROUND.rival, value: 5.7 } };
    expect(explainRound(round, "Civic", 5.8)).toBe("You called slower. Your Civic is slower, by 0.1 s.");
  });

  it("doesn't count seconds for a car that never gets to 100", () => {
    const round: PlayedRound = { ...ROUND, stat: "zeroTo100", rival: { ...ROUND.rival, value: 999 } };
    expect(explainRound(round, "500", 40)).toBe("You called slower. The Humvee never gets to 100.");
  });

  it("explains a dead heat", () => {
    expect(explainRound(ROUND, "Ranger", 150)).toBe("You called more powerful. The numbers are the same, so nobody wins.");
  });
});
