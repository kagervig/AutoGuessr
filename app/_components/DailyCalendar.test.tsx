// @vitest-environment happy-dom
// Tests for DailyCalendar: which days can be opened, and which month it starts on.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
vi.mock("@/app/components/layout/Navbar", () => ({ Navbar: () => null }));

import { DailyCalendar } from "./DailyCalendar";

const UNPLAYED = { played: false, totalScore: null, maxScore: 13_600, rank: null, totalPlayers: null, topPercent: null };

beforeEach(() => {
  mockPush.mockReset();
  const days = [{ ...UNPLAYED, date: "2027-01-02", challengeId: 1 }];
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ json: () => Promise.resolve({ days }) }));
});

describe("DailyCalendar", () => {
  it("starts on the month it is in UTC, whatever the player's own clock says", () => {
    render(<DailyCalendar today="2027-01-05" />);
    expect(screen.getByText("January")).toBeInTheDocument();
    expect(screen.getByText("2027")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
  });

  it("opens a past challenge", async () => {
    render(<DailyCalendar today="2027-01-05" />);
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "2" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "2" }));
    expect(mockPush).toHaveBeenCalledWith("/daily-challenge/2027-01-02");
  });

  it("closes days that had no challenge, but always offers today's", async () => {
    render(<DailyCalendar today="2027-01-05" />);
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "2" })).toBeEnabled());
    expect(screen.getByRole("button", { name: "3" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /5\s*today/i })).toBeEnabled();
  });

  it("cannot page back before the launch month", () => {
    render(<DailyCalendar today="2026-07-20" launchDate="2026-07-05" />);
    expect(screen.getByText("July")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled();
  });

  it("pages back to the launch month and stops there", async () => {
    render(<DailyCalendar today="2026-09-10" launchDate="2026-07-05" />);
    const prev = screen.getByRole("button", { name: "Previous month" });
    expect(prev).toBeEnabled();
    await userEvent.click(prev);
    expect(screen.getByText("August")).toBeInTheDocument();
    await userEvent.click(prev);
    expect(screen.getByText("July")).toBeInTheDocument();
    expect(prev).toBeDisabled();
  });
});
