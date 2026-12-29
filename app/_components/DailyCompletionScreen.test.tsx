// @vitest-environment happy-dom
// Tests for the end of the daily: the score, and what it says about the cards the player can keep.
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PickState } from "@/app/lib/player-cards";
import { DailyCompletionScreen } from "./DailyCompletionScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const CARD = {
  vehicle: { make: "Fiat", model: "Panda", year: 1980, countryOfOrigin: "Italy", rarity: "common" as const },
  imageUrl: "",
};
const RESULT = { sessionId: "s-1", totalScore: 9190, rank: 18, totalPlayers: 212, topPercent: 9, rounds: [true, true, false] };

function mockPicks(picks: Partial<PickState> | null) {
  global.fetch = vi.fn((input: string) => {
    if (input.startsWith("/api/player")) return Promise.resolve({ ok: false } as Response);
    const body = input.startsWith("/api/deck/status")
      ? { count: 0, today: "done", newest: [] }
      : { sessionId: "s-1", rounds: [], pickCount: 0, picked: null, ...picks };
    const ok = input.startsWith("/api/deck/status") || picks !== null;
    return Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);
  }) as never;
}

beforeEach(() => mockPicks({}));

describe("DailyCompletionScreen", () => {
  it("counts the right answers", () => {
    render(<DailyCompletionScreen {...RESULT} />);
    expect(screen.getByText("2 of 3 right")).toBeInTheDocument();
  });

  it("goes straight to choosing two cards", async () => {
    mockPicks({ pickCount: 2 });
    render(<DailyCompletionScreen {...RESULT} />);
    expect(await screen.findByRole("link", { name: "Choose your 2 cards" })).toHaveAttribute("href", "/deck/choose");
  });

  it("offers one card when only one can be picked", async () => {
    mockPicks({ pickCount: 1 });
    render(<DailyCompletionScreen {...RESULT} />);
    expect(await screen.findByRole("link", { name: "Choose your card" })).toBeInTheDocument();
  });

  it("lets the player choose later", async () => {
    mockPicks({ pickCount: 2 });
    render(<DailyCompletionScreen {...RESULT} />);
    expect(await screen.findByRole("link", { name: "Choose later" })).toHaveAttribute("href", "/");
  });

  it.each<[string, Partial<PickState>, boolean[], RegExp]>([
    ["nothing was right", {}, [false, false], /^No card today/],
    ["every right car is already in the deck", {}, [true, false], /^You already have every car/],
    ["the cards were already chosen", { picked: [CARD, CARD] }, [true, true], /^Your two cards are in your deck/],
  ])("says so when %s", async (_, picks, rounds, message) => {
    mockPicks(picks);
    render(<DailyCompletionScreen {...RESULT} rounds={rounds} />);
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("still leads to the deck when this daily gives no cards", async () => {
    mockPicks(null);
    render(<DailyCompletionScreen {...RESULT} />);
    expect(await screen.findByRole("link", { name: "Open my deck" })).toBeInTheDocument();
  });
});
