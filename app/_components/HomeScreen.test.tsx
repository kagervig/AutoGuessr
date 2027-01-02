// @vitest-environment happy-dom
// Tests for HomeScreen: today's challenge, choosing a mode and starting a game.
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import HomeScreen from "./HomeScreen";
import { MODES, type ModeId } from "@/app/lib/constants";
import type { DeckSummary } from "@/app/lib/player-cards";

vi.mock("@/app/_hooks/useProfile", () => ({ useProfile: () => null }));

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: vi.fn() }),
  usePathname: () => "/",
}));

const TODAY = "2026-12-28";
const ALL_MODES: ModeId[] = MODES.map((m) => m.id);

function renderHome(props: Partial<React.ComponentProps<typeof HomeScreen>> = {}) {
  return render(<HomeScreen enabledModes={ALL_MODES} isBattleOn={false} packColor="silver" cardCount={10} today={TODAY} {...props} />);
}

function finishToday() {
  localStorage.setItem("ag_daily_history", JSON.stringify({ [TODAY]: "s-1" }));
}

function mockDeck(status: Partial<DeckSummary> = {}) {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true, json: () => Promise.resolve({ count: 0, today: "open", newest: [], hasStarterPack: false, battle: null, ...status }),
  });
}

const getStrip = (name: RegExp) => within(screen.getByRole("region", { name: "Pick a mode" })).getByRole("button", { name });

beforeEach(() => {
  mockPush.mockReset();
  localStorage.clear();
  mockDeck();
  Element.prototype.scrollIntoView = vi.fn();
});

describe("HomeScreen", () => {
  it.each([...MODES])("lists $label", ({ label }) => {
    renderHome();
    expect(getStrip(new RegExp(`^${label}`))).toBeInTheDocument();
  });

  it("offers today's pack when the browser remembers someone else finishing it", async () => {
    finishToday();
    renderHome();
    expect(await screen.findByRole("button", { name: "Open today's pack" })).toBeInTheDocument();
  });

  it("leads to a starter pack that is waiting", async () => {
    mockDeck({ hasStarterPack: true });
    renderHome();
    expect(await screen.findByRole("link", { name: /Your starter pack is ready to open/ })).toHaveAttribute("href", "/deck/starter");
  });

  describe("card battle", () => {
    it("is left out while it is switched off", () => {
      renderHome();
      expect(screen.queryByRole("link", { name: /Card battle/ })).not.toBeInTheDocument();
    });

    it.each([
      ["how to unlock it", { carCount: 2, hasUnfinished: false }, /Needs 5 different cars. You have 2./],
      ["that it can be played", { carCount: 5, hasUnfinished: false }, /Play five cards/],
      ["that a match is waiting", { carCount: 5, hasUnfinished: true }, /Your match is waiting/],
    ])("says %s", async (_, battle, text) => {
      mockDeck({ battle });
      renderHome({ isBattleOn: true });
      expect(await screen.findByText(text)).toBeInTheDocument();
    });
  });

  it("leaves out a mode that is switched off", () => {
    renderHome({ enabledModes: ["easy"] });
    expect(screen.queryByRole("button", { name: /^Hardcore/ })).not.toBeInTheDocument();
  });

  it("starts with every mode closed", () => {
    renderHome();
    expect(screen.queryByRole("button", { name: "Start Engine" })).not.toBeInTheDocument();
  });

  it("announces which mode is open", async () => {
    renderHome();
    await userEvent.click(getStrip(/^Rookie/));
    expect(getStrip(/^Rookie/)).toHaveAttribute("aria-expanded", "true");
  });

  it("closes the open mode when another is opened", async () => {
    renderHome();
    await userEvent.click(getStrip(/^Rookie/));
    await userEvent.click(getStrip(/^Hardcore/));
    expect(getStrip(/^Rookie/)).toHaveAttribute("aria-expanded", "false");
  });

  it("starts the open mode", async () => {
    renderHome();
    await userEvent.click(getStrip(/^Rookie/));
    await userEvent.click(screen.getByRole("button", { name: "Start Engine" }));
    expect(mockPush).toHaveBeenCalledWith("/game?mode=easy");
  });

  it("opens the mode a player came back from", () => {
    renderHome({ initialMode: "easy" });
    expect(getStrip(/^Rookie/)).toHaveAttribute("aria-expanded", "true");
  });

  it("shows why a game could not start", () => {
    renderHome({ initialMode: "easy", startError: "Not enough cars available." });
    expect(screen.getByRole("alert")).toHaveTextContent("Not enough cars available.");
  });

  describe("today's challenge", () => {
    it.each(["Open today's pack", "Play today's challenge"])("starts from %s", async (name) => {
      renderHome();
      await userEvent.click(screen.getByRole("button", { name }));
      expect(mockPush).toHaveBeenCalledWith("/game?mode=daily");
    });

    it("says how many cars there are", () => {
      renderHome({ cardCount: 7 });
      expect(screen.getByText(/^7 cars\./)).toBeInTheDocument();
    });

    it("offers today's result once it is finished", async () => {
      finishToday();
      renderHome();
      await userEvent.click(screen.getByRole("button", { name: "View Results" }));
      expect(mockPush).toHaveBeenCalledWith("/game?mode=daily");
    });

    it("goes straight to choosing while cards are waiting", async () => {
      mockDeck({ today: "waiting" });
      renderHome();
      await userEvent.click(await screen.findByRole("button", { name: "Choose your cards" }));
      expect(mockPush).toHaveBeenCalledWith("/deck/choose");
    });

    it("offers the result when only the server knows it is finished", async () => {
      mockDeck({ today: "done" });
      renderHome();
      expect(await screen.findByRole("button", { name: "View Results" })).toBeInTheDocument();
    });

    it("is left out when the daily is switched off", () => {
      renderHome({ enabledModes: ["easy"] });
      expect(screen.queryByRole("button", { name: /today/ })).not.toBeInTheDocument();
    });
  });

  it("shows how many cards are in the deck", async () => {
    mockDeck({ count: 18 });
    renderHome({ enabledModes: ["easy"] });
    expect(await screen.findByRole("link", { name: /My deck 18 cards/ })).toHaveAttribute("href", "/deck");
  });

  it("invites a player without cards to start a deck", async () => {
    renderHome();
    expect(await screen.findByRole("link", { name: /Start your deck/ })).toBeInTheDocument();
  });

  it("keeps the drifting cards away from screen readers", () => {
    renderHome();
    expect(screen.queryByRole("button", { name: /Twingo/ })).not.toBeInTheDocument();
  });
});
