import { describe, it, expect } from "vitest";
import { GameMode } from "./constants";
import {
  levenshtein,
  normalise,
  fuzzyMatch,
  selectDistractors,
  scoreRound,
  proLevelBonus,
  maxGameScore,
  scoreStreakRound,
  scoreTimeAttackRound,
  type VehicleForDistractor,
} from "./game";

// ---------------------------------------------------------------------------
// levenshtein algorithm for measuring the "edit distance" between two strings
// If your answer is within 2 edits of the correct answer, it counts as a match
//  - "cat" → "bat" = 1 (one substitution: c→b)
//  - "car" → "cars" = 1 (one insertion: add s)
//  - "kitten" → "sitting" = 3
// ---------------------------------------------------------------------------

const PIXELS = { type: "pixels", settings: { stepSeconds: 2, stepCount: 10 } } as const;

describe("levenshtein", () => {
  it("should return 0 for identical strings", () => {
    expect(levenshtein("ford", "ford")).toBe(0);
  });

  it("should return 0 for two empty strings", () => {
    expect(levenshtein("", "")).toBe(0);
  });

  it("should return the string length when one side is empty", () => {
    expect(levenshtein("abc", "")).toBe(3);
    expect(levenshtein("", "abc")).toBe(3);
  });

  it("should return 1 for a single substitution", () => {
    expect(levenshtein("cat", "bat")).toBe(1);
  });

  it("should return 1 for a single insertion", () => {
    expect(levenshtein("car", "cars")).toBe(1);
  });

  it("should return 1 for a single deletion", () => {
    expect(levenshtein("cars", "car")).toBe(1);
  });

  it("should return 1 for a single substitution", () => {
    expect(levenshtein("ford", "fird")).toBe(1);
  });

  it("should return 3 for kitten to sitting", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// normalise
// ---------------------------------------------------------------------------

describe("normalise", () => {
  it("should lowercase the string", () => {
    expect(normalise("Ford")).toBe("ford");
  });

  it("should strip non-alphanumeric characters", () => {
    expect(normalise("Land Rover")).toBe("landrover");
    expect(normalise("Mercedes-Benz")).toBe("mercedesbenz");
  });

  it("should trim leading and trailing whitespace", () => {
    expect(normalise("  ford  ")).toBe("ford");
  });

  it("should handle an already-normalised string unchanged", () => {
    expect(normalise("toyota")).toBe("toyota");
  });
});

// ---------------------------------------------------------------------------
// fuzzyMatch
// Long names forgive up to 2 typos. Short names, and names with a number, have to be exact.
// ---------------------------------------------------------------------------

describe("fuzzyMatch", () => {
  it("should return true for an exact match", () => {
    expect(fuzzyMatch("Ford", "Ford", [])).toBe(true);
  });

  it("should be case-insensitive and ignore punctuation", () => {
    expect(fuzzyMatch("mercedes benz", "Mercedes-Benz", [])).toBe(true);
  });

  it("should return true when the guess matches an alias", () => {
    expect(fuzzyMatch("Chevy", "Chevrolet", ["Chevy"])).toBe(true);
  });

  it("should return true for a 1-character typo (Levenshtein ≤ 2)", () => {
    expect(fuzzyMatch("Mustag", "Mustang", [])).toBe(true);
  });

  it("should return true for a 2-character typo (Levenshtein ≤ 2)", () => {
    expect(fuzzyMatch("Musang", "Mustang", [])).toBe(true);
  });

  it("should return false when edit distance exceeds 2", () => {
    // "musig" vs "mustang" has edit distance 3
    expect(fuzzyMatch("Musig", "Mustang", [])).toBe(false);
  });

  it("should return false for a completely different string", () => {
    expect(fuzzyMatch("Toyota", "Ford", [])).toBe(false);
  });

  it("should return false when guess matches no alias", () => {
    expect(fuzzyMatch("Chevy", "Chevrolet", ["Chev"])).toBe(false);
  });

  it.each([
    ["944", "911"], ["911", "928"], ["F40", "F50"], ["M5", "M3"], ["A4", "Q7"], ["Golf 3", "Golf 4"],
    ["Golf", "Polo"], ["Fiat", "Seat"], ["VW", "MG"], ["Corsa", "Corsair"],
  ])("should not accept %s for %s, which is a different name", (guess, target) => {
    expect(fuzzyMatch(guess, target, [])).toBe(false);
  });

  it.each([["", "M3"], ["", "Ford"], ["--", "M3"], ["", "红旗"]])("should not accept %j for %s", (guess, target) => {
    expect(fuzzyMatch(guess, target, [])).toBe(false);
  });

  it("should match a name written in another script", () => {
    expect(fuzzyMatch("红旗", "红旗", [])).toBe(true);
  });

  it.each([
    ["Lamborgini", "Lamborghini"], ["Porshe", "Porsche"], ["Mitsibushi", "Mitsubishi"], ["Suprra", "Supra"],
  ])("should forgive the typo in %s for %s", (guess, target) => {
    expect(fuzzyMatch(guess, target, [])).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// selectDistractors
// ---------------------------------------------------------------------------

function makeVehicle(
  overrides: Partial<VehicleForDistractor> & { id: string },
): VehicleForDistractor {
  return {
    make: "TestMake",
    model: "TestModel",
    era: "1980s" as VehicleForDistractor["era"],
    categorySlugs: [],
    ...overrides,
  };
}

describe("selectDistractors", () => {
  it("should return the requested number of distractors", () => {
    const correct = makeVehicle({
      id: "c1",
      make: "Ford",
      model: "Mustang",
      era: "1960s" as VehicleForDistractor["era"],
    });
    const pool = [
      correct,
      makeVehicle({
        id: "d1",
        make: "Chevrolet",
        model: "Camaro",
        era: "1960s" as VehicleForDistractor["era"],
      }),
      makeVehicle({
        id: "d2",
        make: "Dodge",
        model: "Challenger",
        era: "1970s" as VehicleForDistractor["era"],
      }),
      makeVehicle({
        id: "d3",
        make: "Pontiac",
        model: "Firebird",
        era: "1970s" as VehicleForDistractor["era"],
      }),
      makeVehicle({
        id: "d4",
        make: "AMC",
        model: "Javelin",
        era: "1970s" as VehicleForDistractor["era"],
      }),
    ];
    const result = selectDistractors(correct, pool, 3);
    expect(result).toHaveLength(3);
  });

  it("should not include the correct vehicle in the result", () => {
    const correct = makeVehicle({ id: "c1", make: "Ford", model: "Mustang" });
    const pool = [
      correct,
      makeVehicle({ id: "d1", make: "Chevrolet", model: "Camaro" }),
      makeVehicle({ id: "d2", make: "Dodge", model: "Challenger" }),
      makeVehicle({ id: "d3", make: "Pontiac", model: "Firebird" }),
    ];
    const result = selectDistractors(correct, pool, 3);
    expect(result.find((v) => v.id === "c1")).toBeUndefined();
  });

  it("should include at most 1 same-make vehicle", () => {
    const correct = makeVehicle({ id: "c1", make: "Ford", model: "Mustang" });
    const pool = [
      correct,
      makeVehicle({ id: "f1", make: "Ford", model: "Falcon" }),
      makeVehicle({ id: "f2", make: "Ford", model: "Fairlane" }),
      makeVehicle({ id: "d1", make: "Dodge", model: "Challenger" }),
      makeVehicle({ id: "d2", make: "Pontiac", model: "Firebird" }),
    ];
    const result = selectDistractors(correct, pool, 3);
    const sameMakeCount = result.filter((v) => v.make === "Ford").length;
    expect(sameMakeCount).toBeLessThanOrEqual(1);
  });

  it("should deduplicate by make+model", () => {
    const correct = makeVehicle({ id: "c1", make: "Ford", model: "Mustang" });
    const pool = [
      correct,
      makeVehicle({ id: "d1a", make: "Dodge", model: "Challenger" }),
      makeVehicle({ id: "d1b", make: "Dodge", model: "Challenger" }), // duplicate label
      makeVehicle({ id: "d2", make: "Pontiac", model: "Firebird" }),
      makeVehicle({ id: "d3", make: "AMC", model: "Javelin" }),
    ];
    const result = selectDistractors(correct, pool, 3);
    const keys = result.map((v) => `${v.make}|${v.model}`);
    const uniqueKeys = new Set(keys);
    expect(uniqueKeys.size).toBe(keys.length);
  });

  it("should return fewer distractors than requested when pool is small", () => {
    const correct = makeVehicle({ id: "c1", make: "Ford", model: "Mustang" });
    const pool = [
      correct,
      makeVehicle({ id: "d1", make: "Dodge", model: "Challenger" }),
    ];
    const result = selectDistractors(correct, pool, 3);
    expect(result.length).toBeLessThanOrEqual(3);
    expect(result.length).toBe(1);
  });

  describe("with makeConstraint", () => {
    it("should return only distractors from the constrained makes", () => {
      const correct = makeVehicle({ id: "c1", make: "Toyota", model: "Supra" });
      const pool = [
        correct,
        makeVehicle({ id: "t1", make: "Toyota", model: "Celica" }),
        makeVehicle({ id: "t2", make: "Toyota", model: "AE86" }),
        makeVehicle({ id: "t3", make: "Toyota", model: "MR2" }),
        makeVehicle({ id: "f1", make: "Ford", model: "Mustang" }),
        makeVehicle({ id: "f2", make: "Ford", model: "Falcon" }),
      ];
      const result = selectDistractors(correct, pool, 3, ["Toyota"]);
      expect(result).toHaveLength(3);
      expect(result.every((v) => v.make === "Toyota")).toBe(true);
    });

    it("should not include the correct vehicle when constrained", () => {
      const correct = makeVehicle({ id: "c1", make: "Toyota", model: "Supra" });
      const pool = [
        correct,
        makeVehicle({ id: "t1", make: "Toyota", model: "Celica" }),
        makeVehicle({ id: "t2", make: "Toyota", model: "AE86" }),
        makeVehicle({ id: "t3", make: "Toyota", model: "MR2" }),
      ];
      const result = selectDistractors(correct, pool, 3, ["Toyota"]);
      expect(result.find((v) => v.id === "c1")).toBeUndefined();
    });

    it("should deduplicate by make+model when constrained", () => {
      const correct = makeVehicle({ id: "c1", make: "Toyota", model: "Supra" });
      const pool = [
        correct,
        makeVehicle({ id: "t1a", make: "Toyota", model: "Celica" }),
        makeVehicle({ id: "t1b", make: "Toyota", model: "Celica" }), // duplicate label
        makeVehicle({ id: "t2", make: "Toyota", model: "AE86" }),
        makeVehicle({ id: "t3", make: "Toyota", model: "MR2" }),
      ];
      const result = selectDistractors(correct, pool, 3, ["Toyota"]);
      const keys = result.map((v) => `${v.make}|${v.model}`);
      expect(new Set(keys).size).toBe(keys.length);
    });

    it("should return fewer than requested when constrained pool is small", () => {
      const correct = makeVehicle({ id: "c1", make: "Toyota", model: "Supra" });
      const pool = [
        correct,
        makeVehicle({ id: "t1", make: "Toyota", model: "Celica" }),
        makeVehicle({ id: "f1", make: "Ford", model: "Mustang" }),
      ];
      const result = selectDistractors(correct, pool, 3, ["Toyota"]);
      expect(result.length).toBe(1);
    });

    it("should support multiple constrained makes", () => {
      const correct = makeVehicle({ id: "c1", make: "Toyota", model: "Supra" });
      const pool = [
        correct,
        makeVehicle({ id: "t1", make: "Toyota", model: "Celica" }),
        makeVehicle({ id: "h1", make: "Honda", model: "NSX" }),
        makeVehicle({ id: "h2", make: "Honda", model: "Civic" }),
        makeVehicle({ id: "f1", make: "Ford", model: "Mustang" }),
      ];
      const result = selectDistractors(correct, pool, 3, ["Toyota", "Honda"]);
      expect(result).toHaveLength(3);
      expect(result.every((v) => ["Toyota", "Honda"].includes(v.make))).toBe(true);
    });
  });
});

// ---------------------------------------------------------------------------
// scoreRound
// ---------------------------------------------------------------------------

const BASE_PARAMS = {
  elapsedMs: 0,
  timeLimitMs: 60_000,
};

describe("scoreRound", () => {
  // The browser reports the time, so it can be anything.
  it.each([-1, -300_000_000, Number.NaN, Number.POSITIVE_INFINITY])("should keep the time bonus between 0 and 100 for %d ms", (elapsedMs) => {
    const { timeBonus } = scoreRound({
      elapsedMs, timeLimitMs: 30_000, makeCorrect: true, modelCorrect: true, yearDelta: 0, mode: GameMode.Standard,
    });
    expect(timeBonus).toBe(elapsedMs < 0 ? 100 : 0);
  });

  describe("easy mode", () => {
    it("should award make + model points with 1.0 multiplier", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: null,
        mode: GameMode.Easy,
      });
      expect(result.makePoints).toBe(300);
      expect(result.modelPoints).toBe(400);
      expect(result.yearBonus).toBeNull();
      expect(result.modeMultiplier).toBe(1.0);
      expect(result.pointsEarned).toBe(Math.floor((300 + 400 + 100) * 1.0));
    });

    it("should award 0 points when wrong", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: false,
        modelCorrect: false,
        yearDelta: null,
        mode: GameMode.Easy,
      });
      expect(result.makePoints).toBe(0);
      expect(result.modelPoints).toBe(0);
      expect(result.pointsEarned).toBe(0);
    });

    it("should reduce the time bonus when elapsed time is greater than zero", () => {
      const result = scoreRound({
        elapsedMs: 30_000,
        timeLimitMs: 60_000,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: null,
        mode: GameMode.Easy,
      });
      expect(result.timeBonus).toBeLessThan(100);
      expect(result.timeBonus).toBeGreaterThan(0);
    });
  });

  describe("standard mode", () => {
    it("should apply 1.7 multiplier and include year bonus for exact year match", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 0,
        mode: GameMode.Standard,
      });
      expect(result.yearBonus).toBe(200);
      expect(result.modeMultiplier).toBe(1.7);
      expect(result.pointsEarned).toBe(
        Math.floor((300 + 400 + 200 + 100) * 1.7),
      );
    });

    it("should award no model points when make is wrong", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: false,
        modelCorrect: true,
        yearDelta: 0,
        mode: GameMode.Standard,
      });
      expect(result.makePoints).toBe(0);
      expect(result.modelPoints).toBe(0);
    });

    it("should reduce year bonus proportionally for a mid-range yearDelta", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 2,
        mode: GameMode.Standard,
      });
      expect(result.yearBonus).toBe(120); // 200 * (1 - 2/5) = 120
    });

    it("should reduce year bonus to 0 when yearDelta reaches the maximum", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 5,
        mode: GameMode.Standard,
      });
      expect(result.yearBonus).toBe(0);
    });

    it("should clamp year bonus to 0 for large yearDelta", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 10,
        mode: GameMode.Standard,
      });
      expect(result.yearBonus).toBe(0);
    });

    it("should award no time bonus when make is wrong", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: false,
        modelCorrect: false,
        yearDelta: null,
        mode: GameMode.Standard,
      });
      expect(result.timeBonus).toBe(0);
    });
  });

  describe("hardcore mode", () => {
    it("should give maximum multiplier (4.0) at the first reveal step", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 0,
        mode: GameMode.Hardcore,
        reveal: { ...PIXELS, step: 1 },
      });
      expect(result.modeMultiplier).toBeCloseTo(4.0, 5);
    });

    it("should give minimum multiplier (1.0) at the last reveal step", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 0,
        mode: GameMode.Hardcore,
        reveal: { ...PIXELS, step: 11 },
      });
      expect(result.modeMultiplier).toBeCloseTo(1.0, 5);
    });

    it("should clamp revealStep below 1 to 1", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 0,
        mode: GameMode.Hardcore,
        reveal: { ...PIXELS, step: 0 },
      });
      expect(result.modeMultiplier).toBeCloseTo(4.0, 5);
    });

    it("should clamp revealStep above the last step", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 0,
        mode: GameMode.Hardcore,
        reveal: { ...PIXELS, step: 12 },
      });
      expect(result.modeMultiplier).toBeCloseTo(1.0, 5);
    });
  });

  describe("practice mode", () => {
    it("should always return 0 pointsEarned", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 0,
        mode: GameMode.Practice,
      });
      expect(result.pointsEarned).toBe(0);
    });

    it("should award 0 time bonus", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: null,
        mode: GameMode.Practice,
      });
      expect(result.timeBonus).toBe(0);
    });
  });

  describe("custom mode", () => {
    it("should award model points independently of make correctness", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: false,
        modelCorrect: true,
        yearDelta: null,
        mode: GameMode.Custom,
      });
      expect(result.modelPoints).toBe(400);
    });

    it("should not apply year bonus", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: 0,
        mode: GameMode.Custom,
      });
      expect(result.yearBonus).toBeNull();
    });
  });

  describe("time bonus", () => {
    it("should be 100 when elapsedMs is 0", () => {
      const result = scoreRound({
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: null,
        elapsedMs: 0,
        timeLimitMs: 60_000,
        mode: GameMode.Easy,
      });
      expect(result.timeBonus).toBe(100);
    });

    it("should be 0 when elapsedMs equals timeLimitMs", () => {
      const result = scoreRound({
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: null,
        elapsedMs: 60_000,
        timeLimitMs: 60_000,
        mode: GameMode.Easy,
      });
      expect(result.timeBonus).toBe(0);
    });

    it("should be approximately 50 at the halfway point", () => {
      const result = scoreRound({
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: null,
        elapsedMs: 30_000,
        timeLimitMs: 60_000,
        mode: GameMode.Easy,
      });
      expect(result.timeBonus).toBe(50);
    });
  });
});

  describe("daily discovery bonus", () => {
    it("should add DAILY_DISCOVERY_BONUS to pointsEarned on a correct guess", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: null,
        mode: GameMode.Standard,
        isDailyDiscovery: true,
      });
      expect(result.dailyDiscoveryBonus).toBe(1000);
      expect(result.pointsEarned).toBeGreaterThan(0);
      // pointsEarned must include the flat bonus
      const withoutBonus = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: null,
        mode: GameMode.Standard,
        isDailyDiscovery: false,
      });
      expect(result.pointsEarned - withoutBonus.pointsEarned).toBe(1000);
    });

    it("should not add bonus on a wrong guess even if isDailyDiscovery is true", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: false,
        modelCorrect: false,
        yearDelta: null,
        mode: GameMode.Standard,
        isDailyDiscovery: true,
      });
      expect(result.dailyDiscoveryBonus).toBe(0);
      expect(result.pointsEarned).toBe(0);
    });

    it("should award the bonus in practice mode (flat, independent of mode score)", () => {
      const result = scoreRound({
        ...BASE_PARAMS,
        makeCorrect: true,
        modelCorrect: true,
        yearDelta: null,
        mode: GameMode.Practice,
        isDailyDiscovery: true,
      });
      expect(result.dailyDiscoveryBonus).toBe(1000);
      // Practice mode still earns no regular points but the bonus is added
      expect(result.pointsEarned).toBe(1000);
    });
  });

// ---------------------------------------------------------------------------
// proLevelBonus
// ---------------------------------------------------------------------------

describe("proLevelBonus", () => {
  it("should return 0 when there are no guesses", () => {
    expect(proLevelBonus(0, 0)).toBe(0);
  });

  it("should return 0 when all guesses are correct (ratio = 0)", () => {
    expect(proLevelBonus(10, 0)).toBe(0);
  });

  it("should return 100 when incorrectRatio is just above 0.50", () => {
    expect(proLevelBonus(49, 51)).toBe(100);
  });

  it("should return 300 when incorrectRatio is just above 0.70", () => {
    expect(proLevelBonus(29, 71)).toBe(300);
  });

  it("should return 500 when incorrectRatio is just above 0.90", () => {
    expect(proLevelBonus(9, 91)).toBe(500);
  });

  it("should return 1000 when incorrectRatio is just above 0.95", () => {
    expect(proLevelBonus(4, 96)).toBe(1000);
  });

  it("should return 0 when incorrectRatio is exactly 0.50", () => {
    expect(proLevelBonus(50, 50)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// maxGameScore
// ---------------------------------------------------------------------------

describe("maxGameScore", () => {
  it.each([
    [GameMode.Easy, 800],
    [GameMode.Custom, 800],
    [GameMode.Daily, 1360],
    [GameMode.Standard, 1700],
    [GameMode.Hardcore, 4000],
    [GameMode.Practice, 0],
    [GameMode.Decade, 1700],
  ])("should give %s a perfect round of %i", (mode, expected) => {
    expect(maxGameScore(mode, 1)).toBe(expected);
  });

  it("should grow with the number of rounds", () => {
    expect(maxGameScore(GameMode.Easy, 10)).toBe(8000);
  });
});

// ---------------------------------------------------------------------------
// scoreStreakRound
// ---------------------------------------------------------------------------

describe("scoreStreakRound", () => {
  it("should pay more as the streak grows", () => {
    expect(scoreStreakRound(true, 4).pointsEarned).toBe(400);
  });

  it("should pay nothing for a miss", () => {
    expect(scoreStreakRound(false, 4).pointsEarned).toBe(0);
  });

  it("should treat a streak of ten as a perfect game", () => {
    expect(maxGameScore(GameMode.HigherLower, 50)).toBe(5500);
  });
});

// ---------------------------------------------------------------------------
// scoreTimeAttackRound
// ---------------------------------------------------------------------------

describe("scoreTimeAttackRound", () => {
  it.each([[true, 1], [false, 0]])("should score an answer that is correct=%s as %i", (isCorrect, points) => {
    expect(scoreTimeAttackRound(isCorrect).pointsEarned).toBe(points);
  });
});
