// Tests for choosing the daily pack's colour.
import { describe, expect, it } from "vitest";
import { isPackColorList, pickPackColor } from "./pack-colors";

describe("pickPackColor", () => {
  it("keeps the only colour an admin picked", () => {
    expect(pickPackColor(["gold"], "2026-12-28")).toBe("gold");
  });

  it("moves to the next colour each day", () => {
    const days = ["2026-12-30", "2026-12-31", "2027-01-01"].map((date) => pickPackColor(["silver", "red", "blue"], date));
    expect(new Set(days).size).toBe(3);
  });

  it("gives everyone the same colour on the same day", () => {
    expect(pickPackColor(["silver", "red"], "2026-12-28")).toBe(pickPackColor(["silver", "red"], "2026-12-28"));
  });

  it("falls back to the first colour when the date is unreadable", () => {
    expect(pickPackColor(["blue", "red"], "someday")).toBe("blue");
  });
});

describe("isPackColorList", () => {
  it.each([[["silver"]], [["red", "gold", "black"]]])("accepts %j", (value) => {
    expect(isPackColorList(value)).toBe(true);
  });

  it.each([[[]], [["pink"]], [["red", "red"]], ["red"], [null]])("rejects %j", (value) => {
    expect(isPackColorList(value)).toBe(false);
  });
});
