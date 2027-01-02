// Tests for which avatars a player can pick.
import { describe, expect, it } from "vitest";
import { AVATARS, describeUnlock, findAvatar, findNewAvatars, isAvatarUnlocked, toAvatarId } from "./avatars";

function get(id: string) {
  const avatar = findAvatar(id);
  if (!avatar) throw new Error(`There is no ${id}`);
  return avatar;
}

it("uses each id once", () => {
  expect(new Set(AVATARS.map(({ id }) => id)).size).toBe(30);
});

describe("toAvatarId", () => {
  it("keeps the avatar the player picked", () => {
    expect(toAvatarId("gold-key")).toBe("gold-key");
  });

  it.each([null, "goggles"])("gives the plain helmet for %s", (saved) => {
    expect(toAvatarId(saved)).toBe("plain-helmet");
  });
});

describe("isAvatarUnlocked", () => {
  it.each([[4, false], [5, true]])("at level %i, a level 5 avatar being unlocked is %s", (level, expected) => {
    expect(isAvatarUnlocked(get("deep-dish-rim"), level, [])).toBe(expected);
  });

  it("needs the badge, whatever the level", () => {
    expect(isAvatarUnlocked(get("dice-key"), 50, [])).toBe(false);
  });

  it("accepts any tier of the badge", () => {
    expect(isAvatarUnlocked(get("dice-key"), 1, [{ id: "streak", tier: 1 }])).toBe(true);
  });
});

describe("findNewAvatars", () => {
  const findIds = (...args: Parameters<typeof findNewAvatars>) => findNewAvatars(...args).map(({ id }) => id);

  it("finds those between the old level and the new one", () => {
    expect(findIds(2, 5, [])).toEqual(["karting-helmet", "deep-dish-rim"]);
  });

  it("finds those a new badge unlocks", () => {
    expect(findIds(1, 1, [{ id: "streak", tier: 1 }])).toEqual(["dice-key"]);
  });

  it("finds nothing for a higher tier of a badge", () => {
    expect(findIds(1, 1, [{ id: "streak", tier: 2 }])).toEqual([]);
  });
});

describe("describeUnlock", () => {
  it.each([
    ["plain-helmet", null], ["turbofan-rim", "Level 20"], ["dice-key", "Play 3 dailies in a row"],
    ["barn-key", "A certain secret badge"],
  ])("explains %s", (id, text) => {
    expect(describeUnlock(get(id))).toBe(text);
  });
});
