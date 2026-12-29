// @vitest-environment happy-dom
// Tests for the prompt after other modes, in each state of the daily.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DeckStatus } from "@/app/lib/player-cards";
import { DailyPrompt } from "./DailyPrompt";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

function renderPrompt(today: DeckStatus["today"]) {
  global.fetch = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ count: 0, today, newest: [] }) });
  render(<DailyPrompt pack={{ color: "silver", cardCount: 10, date: "2026-12-28" }} />);
}

beforeEach(() => push.mockReset());

describe("DailyPrompt", () => {
  it("asks the player to play the daily to build their deck", async () => {
    renderPrompt("open");
    expect(await screen.findByRole("heading", { name: "Play the daily challenge to build your deck" })).toBeInTheDocument();
  });

  it("starts the daily", async () => {
    renderPrompt("open");
    fireEvent.click(await screen.findByRole("button", { name: "Play today's daily" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/game?mode=daily"));
  });

  it("leads to the cards still to be chosen", async () => {
    renderPrompt("waiting");
    expect(await screen.findByRole("link", { name: "Choose my cards" })).toHaveAttribute("href", "/deck/choose");
  });

  it("leads to the deck once the daily is done", async () => {
    renderPrompt("done");
    expect(await screen.findByRole("link", { name: "Open my deck" })).toHaveAttribute("href", "/deck");
  });
});
