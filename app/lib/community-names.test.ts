// Tests which of a player's repeated answers are dropped.
import { describe, expect, it } from "vitest";
import { findRepeats } from "./community-names";

describe("findRepeats", () => {
  const rows = [
    { id: "newest", photo: "a" }, { id: "other-photo", photo: "b" }, { id: "older", photo: "a" }, { id: "oldest", photo: "a" },
  ];

  it("keeps the first of each group", () => {
    expect(findRepeats(rows, (row) => row.photo).map(({ id }) => id)).toEqual(["older", "oldest"]);
  });

  it("finds nothing when every group has one row", () => {
    expect(findRepeats(rows.slice(0, 2), (row) => row.photo)).toEqual([]);
  });
});
