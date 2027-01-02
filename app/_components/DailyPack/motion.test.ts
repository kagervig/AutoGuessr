// Tests for the Daily Pack's timings and springs.
import { describe, it, expect } from "vitest";
import { toMs, toSpring } from "./motion";

function overshoots(stiffness: number, damping: number): boolean {
  return damping < 2 * Math.sqrt(stiffness) - 1e-6;
}

describe("toSpring", () => {
  it("bounces when the timing asks for it", () => {
    const { stiffness, damping } = toSpring("home", false);
    expect(overshoots(stiffness, damping)).toBe(true);
  });

  it("never bounces in calm motion", () => {
    const { stiffness, damping } = toSpring("home", true);
    expect(overshoots(stiffness, damping)).toBe(false);
  });
});

describe("toMs", () => {
  it("is shorter in calm motion", () => {
    expect(toMs("flip", true)).toBeLessThan(toMs("flip", false));
  });

  it("still plays in calm motion", () => {
    expect(toMs("flip", true)).toBeGreaterThan(0);
  });
});
