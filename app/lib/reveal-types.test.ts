// Tests for checking Hardcore reveal settings.
import { describe, expect, it } from "vitest";
import { REVEAL_TYPES, getRevealType, getSettingsError } from "./reveal-types";

const TILES = getRevealType("tiles").defaults;

describe("getSettingsError", () => {
  it.each(REVEAL_TYPES.map(({ id, defaults }) => [id, defaults] as const))("accepts the defaults for %s", (id, defaults) => {
    expect(getSettingsError(id, defaults)).toBeNull();
  });

  it.each([
    ["nothing", undefined],
    ["a missing setting", { start: 3 }],
    ["a number that is too high", { ...TILES, total: 1000 }],
    ["part of a tile", { ...TILES, total: 9.5 }],
    ["text in place of a number", { ...TILES, every: "4" }],
    ["an option that doesn't exist", { ...TILES, cover: "toString" }],
    ["a setting that doesn't exist", { ...TILES, speed: 1 }],
    ["tiles that all start open", { ...TILES, start: 9, total: 9 }],
  ])("rejects %s", (_, settings) => {
    expect(getSettingsError("tiles", settings)).toEqual(expect.any(String));
  });
});
