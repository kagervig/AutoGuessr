// Tests for toSafeReturnPath.
import { describe, it, expect } from "vitest";
import { toSafeReturnPath } from "./return-path";

describe("toSafeReturnPath", () => {
  it("keeps a path on this site with its query", () => {
    expect(toSafeReturnPath("/results?gameId=xyz&mode=easy")).toBe("/results?gameId=xyz&mode=easy");
  });

  it.each([
    "javascript:alert(1)",
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/\t/evil.test",
    "/..//evil.test",
    "results",
    "",
    undefined,
  ])("rejects %j", (value) => {
    expect(toSafeReturnPath(value)).toBeNull();
  });
});
