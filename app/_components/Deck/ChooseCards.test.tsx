// @vitest-environment happy-dom
// Tests for choosing which cards to keep, and for saving them.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PickRound, PickState } from "@/app/lib/player-cards";
import { ChooseCards } from "./ChooseCards";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
// The page can't load scripts here, so the plain cards are used.
vi.mock("../DailyPack/card-engine", () => ({ loadCardEngine: () => new Promise(() => {}) }));

function makeRound(roundIndex: number, model: string, status: PickRound["status"] = "offered"): PickRound {
  return {
    roundIndex,
    status,
    vehicle: { make: "Fiat", model, year: 1980 + roundIndex, countryOfOrigin: "Italy", rarity: "common" },
    imageUrl: "",
    carId: model,
    isNewCar: true,
    set: { name: "Italy", owned: 3, total: 25 },
  };
}

const ROUNDS = [makeRound(0, "Panda"), makeRound(1, "Uno"), makeRound(2, "Tipo", "missed"), makeRound(3, "Punto", "owned"), makeRound(4, "Bravo")];

function renderChoice(changes: Partial<PickState> = {}) {
  render(<ChooseCards cardCount={5} state={{ sessionId: "s-1", rounds: ROUNDS, pickCount: 2, picked: null, ...changes }} />);
}

const getCard = (name: RegExp) => screen.getByRole("button", { name });
const pick = (name: RegExp) => fireEvent.click(getCard(name));

beforeEach(() => {
  replace.mockReset();
  global.fetch = vi.fn().mockResolvedValue({ ok: true });
});

describe("ChooseCards", () => {
  it("waits for two cards before saving", () => {
    renderChoice();
    pick(/Panda/);
    expect(screen.getByRole("button", { name: "Choose 1 more" })).toBeDisabled();
  });

  it("says how far a card takes its set", () => {
    renderChoice();
    pick(/Panda/);
    expect(screen.getByRole("status")).toHaveTextContent("Fiat Panda takes Italy to 4 of 25.");
  });

  it("says when a card is another version of a car the player has", () => {
    renderChoice({ rounds: [{ ...makeRound(0, "Panda"), isNewCar: false }, makeRound(1, "Uno")] });
    pick(/Panda.*New photo/);
    expect(screen.getByRole("status")).toHaveTextContent("Another photo of your Fiat Panda.");
  });

  it("counts two photos of a new car once", () => {
    renderChoice({ rounds: [makeRound(0, "Panda"), { ...makeRound(1, "Panda"), imageUrl: "" }] });
    screen.getAllByRole("button", { name: /Panda/ }).forEach((card) => fireEvent.click(card));
    expect(screen.getByRole("status")).toHaveTextContent("Fiat Panda takes Italy to 4 of 25.");
  });

  it("puts a card back when it is chosen again", () => {
    renderChoice();
    pick(/Panda/);
    pick(/Panda/);
    expect(getCard(/Panda/)).toHaveAttribute("aria-pressed", "false");
  });

  it("swaps the last card when a third is chosen", () => {
    renderChoice();
    [/Panda/, /Uno/, /Bravo/].forEach(pick);
    expect(getCard(/Uno/)).toHaveAttribute("aria-pressed", "false");
  });

  it.each([/Tipo.*Missed/, /Punto.*In your deck/])("doesn't let %s be chosen", (name) => {
    renderChoice();
    pick(name);
    expect(screen.getByRole("button", { name: "Choose 2" })).toBeDisabled();
  });

  it("asks for one card when there is only one", () => {
    renderChoice({ rounds: [makeRound(0, "Panda")], pickCount: 1 });
    pick(/Panda/);
    expect(screen.getByRole("button", { name: "Put it in my deck" })).toBeEnabled();
  });

  it("sends the rounds of the chosen cards", () => {
    renderChoice();
    [/Panda/, /Bravo/].forEach(pick);
    fireEvent.click(screen.getByRole("button", { name: "Put both in my deck" }));
    expect(fetch).toHaveBeenCalledWith("/api/daily-challenge/cards", expect.objectContaining({
      body: JSON.stringify({ sessionId: "s-1", roundIndexes: [0, 4] }),
    }));
  });

  it("opens the deck once the cards are saved", async () => {
    renderChoice();
    [/Panda/, /Bravo/].forEach(pick);
    fireEvent.click(screen.getByRole("button", { name: "Put both in my deck" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/deck?arrived=1"), { timeout: 3000 });
  });

  it.each([
    ["the server refuses", () => Promise.resolve({ ok: false, status: 500 })],
    ["the connection drops", () => Promise.reject(new Error("Offline"))],
  ])("keeps the choices when %s", async (_, reply) => {
    global.fetch = vi.fn(reply) as never;
    renderChoice();
    [/Panda/, /Bravo/].forEach(pick);
    fireEvent.click(screen.getByRole("button", { name: "Put both in my deck" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Your cards didn't save. Try again."));
    expect(screen.getByRole("button", { name: "Put both in my deck" })).toBeEnabled();
  });
});
