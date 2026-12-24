// @vitest-environment happy-dom
// Tests that the scoring page matches the rules the game applies.
import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import ScoringPage from "./page";

async function getRow(label: string) {
  render(await ScoringPage({ searchParams: Promise.resolve({}) }));
  return within(screen.getByRole("row", { name: new RegExp(`^${label}`) }));
}

describe("ScoringPage", () => {
  it.each([
    ["Rookie", "×1.0", "30s"],
    ["Custom", "×1.0", "30s"],
    ["Standard", "×1.7", "30s"],
    ["Time Attack", "×2.0", "15s"],
    ["Hardcore", "×1.0–×4.0", "30s"],
    ["Daily Challenge", "×1.7", "30s"],
    ["Garage", "×0 (always 0 pts)", "None"],
  ])("lists %s with a %s multiplier and %s limit", async (label, multiplier, limit) => {
    const row = await getRow(label);
    expect(row.getAllByRole("cell").slice(1).map((cell) => cell.textContent)).toEqual([multiplier, limit]);
  });
});
