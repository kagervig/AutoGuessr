// Tests for the checks on what the admin card editor sends.
import { describe, expect, it } from "vitest";
import { parseCard, parseCardReview } from "./card-editor";

const SETTINGS = { v: 1, maker: "BMW" };
const REVIEW = { make: "BMW", edition: "holo", status: "approved", settings: SETTINGS };

describe("parseCard", () => {
  it("should trim the name and keep the settings", () => {
    expect(parseCard({ name: " My BMW ", settings: SETTINGS })).toEqual({ value: { name: "My BMW", settings: SETTINGS } });
  });

  it.each([
    ["nothing", null],
    ["a blank name", { name: "  ", settings: SETTINGS }],
    ["a name that is too long", { name: "x".repeat(61), settings: SETTINGS }],
    ["settings from something else", { name: "BMW", settings: { maker: "BMW" } }],
    ["a list of settings", { name: "BMW", settings: [SETTINGS] }],
    ["settings that are far too big", { name: "BMW", settings: { v: 1, junk: "x".repeat(100_000) } }],
  ])("should refuse %s", (_, body) => {
    expect(parseCard(body).error).toBeTruthy();
  });
});

describe("parseCardReview", () => {
  it("should leave the note empty when there is none", () => {
    expect(parseCardReview(REVIEW)).toEqual({ value: { ...REVIEW, note: "" } });
  });

  it.each([
    ["no make", { ...REVIEW, make: "" }],
    ["an unknown edition", { ...REVIEW, edition: "gold" }],
    ["an unknown status", { ...REVIEW, status: "ok" }],
    ["missing settings", { ...REVIEW, settings: undefined }],
    ["a note that is too long", { ...REVIEW, note: "x".repeat(301) }],
  ])("should refuse %s", (_, body) => {
    expect(parseCardReview(body).error).toBeTruthy();
  });
});
