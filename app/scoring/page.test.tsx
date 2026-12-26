// @vitest-environment happy-dom
// Tests that the scoring page matches the rules the game applies.
import { render, screen, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MODES } from "@/app/lib/constants";
import ScoringPage from "./page";

vi.mock("@/app/lib/feature-flags-server", () => ({ getEnabledModes: async () => MODES.map((m) => m.id) }));

async function getRow(label: string) {
  render(await ScoringPage({ searchParams: Promise.resolve({}) }));
  return within(screen.getByRole("row", { name: new RegExp(`^${label}`) }));
}

describe("ScoringPage", () => {
  it.each([
    ["Rookie", "×1.0", "15s"],
    ["Custom", "×1.0", "30s"],
    ["Standard", "×1.7", "30s"],
    ["Time Attack", "1 point per car", "30s total"],
    ["Hardcore", "×1.0–×4.0", "45s"],
    ["Daily Challenge", "×1.7", "30s"],
    ["Garage", "×0 (always 0 pts)", "None"],
    ["Decade", "×1.7", "30s"],
    ["Higher or Lower", "Grows with your streak", "15s"],
  ])("lists %s with a %s multiplier and %s limit", async (label, multiplier, limit) => {
    const row = await getRow(label);
    expect(row.getAllByRole("cell").slice(1).map((cell) => cell.textContent)).toEqual([multiplier, limit]);
  });
});
