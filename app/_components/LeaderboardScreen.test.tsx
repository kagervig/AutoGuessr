// @vitest-environment happy-dom
// Tests for LeaderboardScreen — survival streak display and mode filter.
import React from "react";
import { render, screen, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import LeaderboardScreen from "./LeaderboardScreen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...rest }: React.HTMLAttributes<HTMLElement>) =>
      React.createElement("div", rest, children),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <React.Fragment>{children}</React.Fragment>
  ),
}));

function mockFetchWith(entries: object[]) {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve(entries),
  } as Response);
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("LeaderboardScreen", () => {
  describe("survival streak display", () => {
    it("shows 'Round N' secondary stat for survival entries", async () => {
      mockFetchWith([
        { rank: 1, initials: "AAA", score: 5000, mode: "survival", date: "2024-01-01T00:00:00Z", survivalStreak: 14 },
      ]);

      render(<LeaderboardScreen />);
      await act(async () => { await Promise.resolve(); });

      expect(screen.getByText("Round 14")).toBeInTheDocument();
    });

    it("does not show Round N for non-survival entries", async () => {
      mockFetchWith([
        { rank: 1, initials: "AAA", score: 5000, mode: "standard", date: "2024-01-01T00:00:00Z" },
      ]);

      render(<LeaderboardScreen />);
      await act(async () => { await Promise.resolve(); });

      expect(screen.queryByText(/Round \d+/)).not.toBeInTheDocument();
    });
  });

  describe("mode filter", () => {
    it("renders a Survival filter button", async () => {
      mockFetchWith([]);
      render(<LeaderboardScreen />);
      await act(async () => { await Promise.resolve(); });
      expect(screen.getByRole("button", { name: /survival/i })).toBeInTheDocument();
    });
  });

  describe("empty state", () => {
    it("shows a prompt when no entries are returned", async () => {
      mockFetchWith([]);
      render(<LeaderboardScreen />);
      await act(async () => { await Promise.resolve(); });
      expect(screen.getByText(/no scores yet/i)).toBeInTheDocument();
    });
  });
});
