// Tests for which binder cover a player gets.
import { expect, it } from "vitest";
import { getCover } from "./covers";

it("uses the cover the player chose", () => {
  expect(getCover("green", 5).id).toBe("green");
});

it.each([["one above their level", "black"], ["one that doesn't exist", "plaid"], ["none", null]])(
  "gives the first cover to a player with %s", (_, id) => {
    expect(getCover(id, 5).id).toBe("red");
  },
);
