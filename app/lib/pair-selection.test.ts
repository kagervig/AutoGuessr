// Tests for choosing Higher or Lower pairs.
import { describe, expect, it } from "vitest";
import { selectPairs } from "./pair-selection";

function makeCar(vehicleId: string, year: number) {
  return { vehicleId, vehicle: { year } };
}

describe("selectPairs", () => {
  it("puts the older car first", () => {
    expect(selectPairs([makeCar("new", 2010), makeCar("old", 1970)], 5, 3)).toEqual([
      { older: makeCar("old", 1970), newer: makeCar("new", 2010) },
    ]);
  });

  it("never pairs cars from the same year", () => {
    expect(selectPairs([makeCar("a", 1990), makeCar("b", 1990)], 5, 1)).toEqual([]);
  });

  it("skips cars closer than the minimum gap", () => {
    const [pair] = selectPairs([makeCar("a", 1990), makeCar("b", 1992), makeCar("c", 1993)], 5, 3);
    expect(pair.newer.vehicleId).toBe("c");
  });

  it("uses each vehicle once", () => {
    expect(selectPairs([makeCar("a", 1970), makeCar("a", 1970), makeCar("b", 1990)], 5, 3)).toHaveLength(1);
  });

  it("stops at the most pairs allowed", () => {
    const cars = Array.from({ length: 20 }, (_, i) => makeCar(`v${i}`, 1900 + i * 5));
    expect(selectPairs(cars, 4, 3)).toHaveLength(4);
  });
});
