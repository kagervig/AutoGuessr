// Tests for filter parsing and serializing.
import { describe, it, expect } from "vitest";
import { hasFilters, parseFilterConfig, serializeFilterConfig } from "./filter-config";

const EMPTY = { categorySlugs: [], regionSlugs: [], countries: [], makes: [] };
const JAPAN = { ...EMPTY, countries: ["JP"] };

describe("parseFilterConfig", () => {
  it("reads back what was serialized", () => {
    expect(parseFilterConfig(serializeFilterConfig(JAPAN))).toEqual(JAPAN);
  });

  it("reads links that were encoded twice", () => {
    expect(parseFilterConfig(encodeURIComponent(JSON.stringify(JAPAN)))).toEqual(JAPAN);
  });

  it("reads an object saved with a game", () => {
    expect(parseFilterConfig({ countries: ["JP"] })).toEqual(JAPAN);
  });

  it.each([["broken JSON", "{oops"], ["nothing", undefined], ["null", null], ["values of the wrong type", { countries: "JP" }]])(
    "treats %s as no filters",
    (_name, raw) => {
      expect(parseFilterConfig(raw)).toEqual(EMPTY);
    },
  );
});

describe("hasFilters", () => {
  it("is false when every list is empty", () => {
    expect(hasFilters(EMPTY)).toBe(false);
  });

  it("is true when any list has a value", () => {
    expect(hasFilters(JAPAN)).toBe(true);
  });
});
