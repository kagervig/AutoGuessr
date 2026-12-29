// Tests for turning stored countries into labels.
import { describe, expect, it } from "vitest";
import { toCountryLabel } from "./countries";

describe("toCountryLabel", () => {
  it.each([
    ["US", "USA"],
    ["United States", "USA"],
    ["GB", "UK"],
    ["United Kingdom", "UK"],
    ["DE", "Germany"],
    ["germany", "Germany"],
    ["KR", "South Korea"],
    ["Turkey", "Türkiye"],
  ])("labels %s as %s", (stored, label) => {
    expect(toCountryLabel(stored)).toBe(label);
  });

  it("returns null for something that is not a country", () => {
    expect(toCountryLabel("chic")).toBeNull();
  });
});
