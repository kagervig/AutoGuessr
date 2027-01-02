// @vitest-environment happy-dom
// Tests for what the player is told they earned.
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { Rewards } from "@/app/lib/awards";
import { getLevelProgress } from "@/app/lib/levels";
import { RewardPanel } from "./RewardPanel";

vi.mock("@/app/_hooks/useProfile", () => ({ useProfile: () => null }));

function mockRewards(rewards: Partial<Rewards> | null) {
  const body = { gained: 100, before: getLevelProgress(0), after: getLevelProgress(100), badges: [], ...rewards };
  global.fetch = vi.fn().mockResolvedValue({ ok: rewards !== null, json: () => Promise.resolve(body) });
}

beforeEach(() => {
  // Without the climb, the end of it shows straight away.
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
});

it("shows the XP and how far the next level is", async () => {
  mockRewards({});
  render(<RewardPanel gameId="g-1" />);
  expect(await screen.findByText("50 XP to level 2")).toBeInTheDocument();
});

it("announces a new level", async () => {
  mockRewards({ gained: 170, after: getLevelProgress(170) });
  render(<RewardPanel gameId="g-1" />);
  expect(await screen.findByText("Level 2 reached.")).toBeInTheDocument();
});

it("shows a new badge", async () => {
  mockRewards({ badges: [{ id: "first-daily", tier: 1 }] });
  render(<RewardPanel dailySessionId="s-1" />);
  expect(await screen.findByText("Green Light")).toBeInTheDocument();
});

it("shows an avatar that the new level unlocked", async () => {
  mockRewards({ gained: 170, after: getLevelProgress(170) });
  render(<RewardPanel gameId="g-1" />);
  expect(await screen.findByText("Nineties Remote")).toBeInTheDocument();
});

it("stays out of the way when there is nothing to show", async () => {
  mockRewards({ gained: 0 });
  const { container } = render(<RewardPanel gameId="g-1" />);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});
