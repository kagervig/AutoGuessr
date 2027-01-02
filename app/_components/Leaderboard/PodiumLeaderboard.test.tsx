// @vitest-environment happy-dom
// Tests for the podium leaderboard's list of places and its play button.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameMode } from "@/app/lib/constants";
import type { LeaderboardEntry } from "@/app/api/leaderboard/route";
import { PodiumLeaderboard } from "./PodiumLeaderboard";

const startGame = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/app/_hooks/useStartGame", () => ({ useStartGame: () => ({ startGame }) }));
vi.mock("@/app/_hooks/useDeckStatus", () => ({ useDeckStatus: () => ({ today: "open", count: 0, newest: [] }) }));
vi.mock("@/app/_components/Home/CardStorm", () => ({ CardStorm: () => null }));

// Five guests who share a place and have the same initials.
const entries: LeaderboardEntry[] = Array.from({ length: 5 }, () => ({
  place: 1, isTied: true, isYou: false, name: "ABC", isGuest: true, level: null,
  avatarId: null, hasRing: false, score: 100, detail: null, places: {},
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ entries, you: null, total: 5 }) }));
});
afterEach(() => vi.unstubAllGlobals());

const show = () => render(<PodiumLeaderboard initialBoard={GameMode.Daily} enabledModes={[GameMode.Daily]} />);

describe("PodiumLeaderboard", () => {
  it("lists tied players with the same initials without clashing keys", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    show();
    expect(await screen.findAllByRole("listitem")).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("starts today's daily from the play button, not the calendar", async () => {
    show();
    const [play] = await screen.findAllByRole("button", { name: /play/i });
    await userEvent.click(play);
    expect(startGame).toHaveBeenCalledWith(GameMode.Daily);
    expect(push).not.toHaveBeenCalled();
  });
});
