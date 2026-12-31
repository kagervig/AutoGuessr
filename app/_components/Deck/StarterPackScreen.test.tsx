// @vitest-environment happy-dom
// Tests for opening the starter pack and putting its cards in the deck.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StarterPackScreen } from "./StarterPackScreen";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
// The page can't load scripts here, so the plain cards are used.
vi.mock("../DailyPack/card-engine", () => ({ loadCardEngine: () => new Promise(() => {}) }));

const CARDS = Array.from({ length: 8 }, (_, i) => ({
  vehicle: { make: "Fiat", model: `No${i}`, year: 1980, countryOfOrigin: "Italy", rarity: "common" as const },
  imageUrl: "",
}));
const SAVE = { name: "Put them in my deck" };

function renderPack(canSave = false) {
  render(<StarterPackScreen pack={{ grantId: "pack-1", cards: CARDS }} canSave={canSave} />);
}

async function openPack(canSave = false) {
  renderPack(canSave);
  fireEvent.click(screen.getByRole("button", { name: "Open it for me" }));
  return screen.findByRole("button", SAVE, { timeout: 8000 });
}

beforeEach(() => {
  replace.mockReset();
  global.fetch = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ deckCount: 10 }) });
});

describe("StarterPackScreen", () => {
  it("doesn't name the cars before the pack is open", () => {
    renderPack();
    expect(screen.queryByText(/No0/)).not.toBeInTheDocument();
  });

  it("shows every card once the pack is open", async () => {
    await openPack();
    expect(screen.getAllByRole("img", { name: /^Fiat No\d, 1980$/ })).toHaveLength(8);
  }, 10_000);

  it("saves the pack", async () => {
    fireEvent.click(await openPack());
    expect(fetch).toHaveBeenCalledWith("/api/cards/grants/pack-1", { method: "POST" });
  }, 10_000);

  it("goes to the deck once the cards are saved", async () => {
    fireEvent.click(await openPack());
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/deck"));
  }, 10_000);

  it("asks a guest to sign in to keep all of their cards", async () => {
    fireEvent.click(await openPack(true));
    expect(await screen.findByText(/Sign in to keep your 10 cards/)).toBeInTheDocument();
  }, 10_000);

  it("lets a guest skip signing in", async () => {
    fireEvent.click(await openPack(true));
    expect(await screen.findByRole("link", { name: "Not now" })).toHaveAttribute("href", "/deck");
  }, 10_000);

  it("lets the player try again when the cards don't save", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    fireEvent.click(await openPack());
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Your cards didn't save. Try again."));
    expect(screen.getByRole("button", SAVE)).toBeEnabled();
  }, 10_000);
});
