// @vitest-environment happy-dom
// Tests for the LeaderboardScreen mode filters.
import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import LeaderboardScreen from "./LeaderboardScreen";
import { MODES } from "@/app/lib/constants";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve([]) } as Response);
});

describe("LeaderboardScreen", () => {
  it.each(["Daily Challenge", "Custom", "Garage", "Decade"])("does not offer %s, which has no leaderboard", async (label) => {
    render(<LeaderboardScreen enabledModes={MODES.map((m) => m.id)} />);
    await screen.findByText(/No scores yet/);
    expect(screen.queryByRole("button", { name: label })).not.toBeInTheDocument();
  });

  it("shows every mode when the link names one without a leaderboard", async () => {
    render(<LeaderboardScreen initialMode="daily" enabledModes={MODES.map((m) => m.id)} />);
    await screen.findByText(/No scores yet/);
    expect(screen.getByRole("button", { name: "All modes" })).toHaveAttribute("aria-pressed", "true");
  });
});
