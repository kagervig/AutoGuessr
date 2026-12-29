// Tests for the rules on players' names.
import { expect, it } from "vitest";
import { getUsernameProblem, toUsernameKey } from "./usernames";

it.each(["kris", "Lancia_037", "GT3"])("accepts %s", (name) => {
  expect(getUsernameProblem(name)).toBeNull();
});

it.each(["ab", "a".repeat(17), "two words", "<b>hi</b>", "café", ""])("refuses %j, which breaks the format", (name) => {
  expect(getUsernameProblem(name)).toMatch(/^Use 3 to 16/);
});

it.each(["Admin", "AutoGuessr", "deleted_1"])("keeps %s for the site", (name) => {
  expect(getUsernameProblem(name)).toBe("That name is reserved.");
});

it.each(["fuck", "f_u_c_k", "Sh1tbox"])("refuses a rude name such as %s", (name) => {
  expect(getUsernameProblem(name)).toBe("Please choose another name.");
});

it("treats capitals as the same name", () => {
  expect(toUsernameKey(" KriS ")).toBe("kris");
});
