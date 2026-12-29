// @vitest-environment happy-dom
// Tests for HomeScreen: choosing a mode and starting a game.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import HomeScreen from "./HomeScreen";
import { MODES } from "@/app/lib/constants";

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: vi.fn() }),
  usePathname: () => "/",
}));

beforeEach(() => {
  mockPush.mockReset();
  localStorage.clear();
});

describe("HomeScreen", () => {
  it.each([...MODES])("renders the $label mode card", ({ label }) => {
    render(<HomeScreen enabledModes={MODES.map((m) => m.id)} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  const ALL_MODES = MODES.map((m) => m.id);

  it("announces which mode is selected", async () => {
    render(<HomeScreen enabledModes={ALL_MODES} />);
    await userEvent.click(screen.getByRole("button", { name: /Rookie/ }));
    expect(screen.getByRole("button", { name: /Rookie/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("starts the selected mode", async () => {
    render(<HomeScreen enabledModes={ALL_MODES} />);
    await userEvent.click(screen.getByRole("button", { name: /Rookie/ }));
    await userEvent.click(screen.getByRole("button", { name: "Start Engine" }));
    expect(mockPush.mock.calls[0][0]).toMatch(/^\/game\?mode=easy/);
  });

  it("offers today's result once the Daily Challenge is finished", async () => {
    localStorage.setItem("ag_daily_history", JSON.stringify({ [new Date().toISOString().slice(0, 10)]: "s-1" }));
    render(<HomeScreen enabledModes={ALL_MODES} />);
    await userEvent.click(screen.getByRole("button", { name: /Daily Challenge/ }));
    await userEvent.click(screen.getByRole("button", { name: "View Results" }));
    expect(mockPush).toHaveBeenCalledWith("/game?mode=daily");
  });

  it("shows why a game could not start", () => {
    render(<HomeScreen enabledModes={ALL_MODES} initialMode="easy" startError="Not enough cars available." />);
    expect(screen.getByRole("alert")).toHaveTextContent("Not enough cars available.");
  });
});
