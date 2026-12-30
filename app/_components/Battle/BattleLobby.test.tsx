// @vitest-environment happy-dom
// Tests for choosing a mode and five cards.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MatchCard } from "@/app/lib/battle-match";
import { BattleLobby } from "./BattleLobby";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/battle" }));
vi.mock("@/app/_hooks/useProfile", () => ({ useProfile: () => null }));
vi.mock("@/app/_hooks/useDeckStatus", () => ({ useDeckStatus: () => null }));
vi.mock("../DailyPack/card-engine", () => ({ loadCardEngine: () => new Promise(() => {}) }));

/** Each car is best at a different stat. */
function makeCar(index: number): MatchCard {
  return {
    id: `car-${index}`, powerHp: 100, topSpeedKmh: 180, zeroTo100: 9, weightKg: 1100, engineCc: 1600, marketValueUsd: 9000, numberBuilt: 50_000,
    ranks: Array.from({ length: 7 }, (_, i) => (i === index % 7 ? 0.99 : 0.5)),
    card: { vehicle: { make: "Fiat", model: `No${index}`, year: 1980, countryOfOrigin: "Italy", rarity: "common" }, imageUrl: "" },
  };
}

function renderLobby(carCount = 6, props: Partial<React.ComponentProps<typeof BattleLobby>> = {}) {
  render(
    <BattleLobby cars={Array.from({ length: carCount }, (_, i) => makeCar(i))} unfinished={null} hasStarterPack={false} lastMatch={null} {...props} />,
  );
}

const choose = (index: number) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Fiat No${index},`) }));

beforeEach(() => {
  push.mockReset();
  window.scrollTo = vi.fn();
  global.fetch = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ id: "battle-1" }) });
});

describe("BattleLobby", () => {
  it("says how to unlock card battle", () => {
    renderLobby(2);
    expect(screen.getByText(/Finish the daily and keep two cards/)).toBeInTheDocument();
  });

  it("leads to a starter pack that would unlock it", () => {
    renderLobby(2, { hasStarterPack: true });
    expect(screen.getByRole("link", { name: "Open it" })).toHaveAttribute("href", "/deck/starter");
  });

  it("leads back to an unfinished match", () => {
    renderLobby(6, { unfinished: { id: "battle-9", mode: "easy", roundsPlayed: 2 } });
    expect(screen.getByRole("link", { name: "Carry on" })).toHaveAttribute("href", "/battle/battle-9");
  });

  it("says what a card is best at", () => {
    renderLobby(6, { lastMatch: { mode: "blind", carIds: [] } });
    expect(screen.getByRole("button", { name: "Fiat No3, 1980. Best at Weight: heavier" })).toBeInTheDocument();
  });

  it("names the mode", () => {
    renderLobby(6, { lastMatch: { mode: "easy", carIds: [] } });
    expect(screen.getByText(/^Easy match\. Each stat works once/)).toBeInTheDocument();
  });

  it("starts a match with the cards in the order they were chosen", async () => {
    renderLobby();
    fireEvent.click(screen.getByRole("button", { name: /^Blind/ }));
    [4, 0, 1, 2, 3].forEach(choose);
    fireEvent.click(screen.getByRole("button", { name: "Start match" }));
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))).toEqual({
      mode: "blind", carIds: ["car-4", "car-0", "car-1", "car-2", "car-3"],
    });
  });

  it("goes to the match", async () => {
    renderLobby(6, { lastMatch: { mode: "easy", carIds: ["car-0", "car-1", "car-2", "car-3", "car-4"] } });
    fireEvent.click(screen.getByRole("button", { name: "Start match" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/battle/battle-1"));
  });

  it("doesn't start with fewer than five", () => {
    renderLobby(6, { lastMatch: { mode: "easy", carIds: ["car-0"] } });
    fireEvent.click(screen.getByRole("button", { name: "1 of 5 picked" }));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("doesn't take a sixth card", () => {
    renderLobby(6, { lastMatch: { mode: "easy", carIds: ["car-0", "car-1", "car-2", "car-3", "car-4"] } });
    expect(screen.getByRole("button", { name: /^Fiat No5,/ })).toBeDisabled();
  });

  it("can choose the cards", () => {
    renderLobby(8, { lastMatch: { mode: "easy", carIds: [] } });
    fireEvent.click(screen.getByRole("button", { name: "Pick for me" }));
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(5);
  });

  it("lets the player try again when the match doesn't start", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    renderLobby(6, { lastMatch: { mode: "easy", carIds: ["car-0", "car-1", "car-2", "car-3", "car-4"] } });
    fireEvent.click(screen.getByRole("button", { name: "Start match" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("The match didn't start. Try again."));
  });
});
