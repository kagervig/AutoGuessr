// Tests for the rules of card battle.
import { describe, expect, it } from "vitest";
import {
  type BattleCar, canPlay, chooseRival, getBestStat, HAND_SIZE, isMatchWon, judgeRound, pickHand, RIVAL_POOL_SIZE,
} from "./battle-rules";
import { BATTLE_STATS, NEVER_REACHES_100 } from "./battle-stats";
import { createSeededRandom } from "./seeded-random";

const MIDDLE_RANKS = BATTLE_STATS.map(() => 0.5);

function makeCar(id: string, changes: Partial<BattleCar> = {}): BattleCar {
  return {
    id, powerHp: 200, topSpeedKmh: 210, zeroTo100: 8, weightKg: 1400, engineCc: 2000, marketValueUsd: 20000,
    numberBuilt: 100000, ranks: MIDDLE_RANKS, ...changes,
  };
}

/** A car whose ranks are all in the middle, but for some of them. */
function makeRanked(id: string, ranks: Partial<Record<(typeof BATTLE_STATS)[number], number>>, changes: Partial<BattleCar> = {}) {
  return makeCar(id, { ranks: BATTLE_STATS.map((stat) => ranks[stat] ?? 0.5), ...changes });
}

describe("judgeRound", () => {
  const low = makeCar("low", {
    powerHp: 1, topSpeedKmh: 1, zeroTo100: 1, weightKg: 1, engineCc: 1, marketValueUsd: 1, numberBuilt: 1,
  });
  const high = makeCar("high", {
    powerHp: 2, topSpeedKmh: 2, zeroTo100: 2, weightKg: 2, engineCc: 2, marketValueUsd: 2, numberBuilt: 2,
  });

  describe.each(BATTLE_STATS)("%s", (stat) => {
    it("wins when higher is right", () => {
      expect(judgeRound(high, low, stat, "higher")).toBe("win");
    });

    it("loses when higher is wrong", () => {
      expect(judgeRound(low, high, stat, "higher")).toBe("lose");
    });

    it("wins when lower is right", () => {
      expect(judgeRound(low, high, stat, "lower")).toBe("win");
    });

    it("loses when lower is wrong", () => {
      expect(judgeRound(high, low, stat, "lower")).toBe("lose");
    });
  });

  it.each(["higher", "lower"] as const)("is a draw when the numbers are equal and the call is %s", (call) => {
    expect(judgeRound(makeCar("a"), makeCar("b"), "powerHp", call)).toBe("draw");
  });

  it("counts any engine as bigger than an electric rival's", () => {
    expect(judgeRound(makeCar("petrol"), makeCar("electric", { engineCc: 0 }), "engineCc", "higher")).toBe("win");
  });

  it("counts a car that never reaches 100 km/h as the slowest", () => {
    const never = makeCar("never", { zeroTo100: NEVER_REACHES_100 });
    expect(judgeRound(never, makeCar("slow", { zeroTo100: 60 }), "zeroTo100", "higher")).toBe("win");
  });
});

describe("canPlay", () => {
  it("allows a stat that hasn't been used", () => {
    expect(canPlay(makeCar("a"), "powerHp", ["weightKg"])).toBe(true);
  });

  it("refuses a stat used earlier in the match", () => {
    expect(canPlay(makeCar("a"), "powerHp", ["powerHp"])).toBe(false);
  });

  it("refuses engine size on an electric card", () => {
    expect(canPlay(makeCar("electric", { engineCc: 0 }), "engineCc", [])).toBe(false);
  });
});

describe("isMatchWon", () => {
  it("is won with four rounds", () => {
    expect(isMatchWon(["win", "win", "lose", "win", "win"])).toBe(true);
  });

  it("doesn't count a draw as a win", () => {
    expect(isMatchWon(["win", "win", "draw", "win", "lose"])).toBe(false);
  });
});

describe("chooseRival", () => {
  const card = makeRanked("card", { powerHp: 0.9 });
  const similar = makeRanked("similar", { powerHp: 0.85 });
  const different = makeRanked("different", { powerHp: 0.1 });

  it("chooses the car whose ranks are closest to the card's", () => {
    expect(chooseRival(card, [different, similar], [])?.id).toBe("similar");
  });

  it("never chooses the card itself", () => {
    expect(chooseRival(card, [card, different], [])?.id).toBe("different");
  });

  it("never chooses a car in the hand or one already met", () => {
    expect(chooseRival(card, [similar, different], ["similar"])?.id).toBe("different");
  });

  it("has no rival when every car is left out", () => {
    expect(chooseRival(card, [similar], ["similar"])).toBeNull();
  });

  it("makes the same choice for the same random source", () => {
    const cars = Array.from({ length: 500 }, (_, i) => makeRanked(`car-${i}`, { powerHp: i / 500 }));
    const choose = () => chooseRival(card, cars, [], createSeededRandom("match-1"))?.id;
    expect(choose()).toBe(choose());
  });

  it("only looks at as many cars as the pool holds", () => {
    const strangers = Array.from({ length: RIVAL_POOL_SIZE }, (_, i) => makeRanked(`car-${i}`, { powerHp: 0.1 }));
    // A source that always gives the highest number leaves the list in its order, so the last car isn't reached.
    expect(chooseRival(card, [...strangers, similar], [], () => 1 - Number.EPSILON)?.id).not.toBe("similar");
  });

  it("fills the pool after leaving cars out", () => {
    const met = Array.from({ length: RIVAL_POOL_SIZE }, (_, i) => makeCar(`met-${i}`));
    expect(chooseRival(card, [...met, similar], met.map(({ id }) => id), () => 1 - Number.EPSILON)?.id).toBe("similar");
  });
});

describe("getBestStat", () => {
  it("calls higher on a stat near the top", () => {
    expect(getBestStat(makeRanked("a", { powerHp: 0.95, weightKg: 0.2 }))).toMatchObject({ stat: "powerHp", call: "higher" });
  });

  it("calls lower on a stat near the bottom", () => {
    expect(getBestStat(makeRanked("a", { powerHp: 0.8, weightKg: 0.02 }))).toMatchObject({ stat: "weightKg", call: "lower" });
  });

  it("passes over a used stat", () => {
    expect(getBestStat(makeRanked("a", { powerHp: 0.95, weightKg: 0.1 }), ["powerHp"])?.stat).toBe("weightKg");
  });

  it("passes over engine size on an electric card", () => {
    expect(getBestStat(makeRanked("a", { engineCc: 0, powerHp: 0.7 }, { engineCc: 0 }))?.stat).toBe("powerHp");
  });

  it("has none once every stat is used", () => {
    expect(getBestStat(makeCar("a"), BATTLE_STATS)).toBeNull();
  });
});

describe("pickHand", () => {
  it("picks cards that are good at different things", () => {
    const fast = [0.99, 0.98, 0.97].map((rank, i) => makeRanked(`fast-${i}`, { topSpeedKmh: rank }));
    const others = [
      makeRanked("strong", { powerHp: 0.8 }), makeRanked("light", { weightKg: 0.2 }),
      makeRanked("dear", { marketValueUsd: 0.8 }), makeRanked("rare", { numberBuilt: 0.2 }),
    ];
    expect(pickHand([...fast, ...others]).map(({ id }) => id).toSorted()).toEqual(["dear", "fast-0", "light", "rare", "strong"]);
  });

  it("uses a car once, however many of its cards there are", () => {
    const cards = ["a", "a", "a", "b", "c", "d", "e"].map((id) => makeCar(id));
    expect(new Set(pickHand(cards).map(({ id }) => id)).size).toBe(HAND_SIZE);
  });

  it("gives a short hand when there are too few cars", () => {
    expect(pickHand([makeCar("a"), makeCar("b")])).toHaveLength(2);
  });
});
