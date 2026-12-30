// @vitest-environment happy-dom
// Tests for the deck: its sets and pages, opening a card, and what it says while it is empty.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildDeckBook, type DeckCar } from "@/app/lib/deck-book";
import { COVERS } from "@/app/lib/covers";
import { DeckScreen } from "./DeckScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
// The page can't load scripts here, so the plain cards are used.
vi.mock("../DailyPack/card-engine", () => ({ loadCardEngine: () => new Promise(() => {}) }));

const CARD = { id: "card-1", imageUrl: "", rarity: "rare", earnedAt: "2026-12-01T12:00:00.000Z" } as const;

function makeCars(country: string, count: number, ownedIndex = -1): DeckCar[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${country}-${i}`, make: country, model: `No${i}`, year: 1990 + i, country, cards: i === ownedIndex ? [CARD] : [], versionCount: 1,
  }));
}

function renderDeck(cars: DeckCar[], props: Partial<React.ComponentProps<typeof DeckScreen>> = {}) {
  render(
    <DeckScreen
      book={buildDeckBook(cars)} daily="done" hasStarterPack={false} isDailyOn today="2026-12-28" hasArrivals={false}
      cover={COVERS[0]} arrivalNote={null} canSave={false} {...props}
    />,
  );
}

const waitForCover = () => waitFor(() => expect(screen.queryByText("My deck", { selector: "b" })).not.toBeInTheDocument(), { timeout: 3000 });

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue({ ok: false });
});

describe("DeckScreen", () => {
  it("sizes a missing car's name by its longest word", () => {
    const [car] = makeCars("Japan", 1);
    renderDeck([{ ...car, make: "Mercedes-Benz", model: "300 SL" }]);
    expect(screen.getByText("Mercedes-Benz 300 SL").style.getPropertyValue("--longest-word")).toBe("9");
  });

  it("opens at the newest card", () => {
    renderDeck([...makeCars("Japan", 10), ...makeCars("Italy", 5, 2)]);
    expect(screen.getByRole("button", { name: "Italy No2, 1992. Open card" })).toBeInTheDocument();
  });

  it("offers a guest a way to keep their deck", () => {
    renderDeck(makeCars("Italy", 5, 2), { canSave: true });
    expect(screen.getByRole("link", { name: /Keep it/ })).toHaveAttribute("href", "/profile");
  });

  it.each([["with cards", 2], ["with no cards", -1]])("offers a starter pack to a player %s", (_, ownedIndex) => {
    renderDeck(makeCars("Italy", 5, ownedIndex), { hasStarterPack: true });
    expect(screen.getByRole("link", { name: /Open it/ })).toHaveAttribute("href", "/deck/starter");
  });

  it("says what new cards gave the player", () => {
    renderDeck(makeCars("Italy", 5, 2), { canSave: true, arrivalNote: "+30 XP" });
    expect(screen.getByText("+30 XP")).toBeInTheDocument();
  });

  it("names the car missing from an empty pocket", () => {
    renderDeck(makeCars("Italy", 5, 2));
    expect(screen.getByText("Italy No3")).toBeInTheDocument();
  });

  it("marks the set on show", () => {
    renderDeck([...makeCars("Japan", 10), ...makeCars("Italy", 5, 2)]);
    expect(screen.getByRole("button", { name: /^Italy/, current: true })).toBeInTheDocument();
  });

  it("goes to a set when it is chosen", async () => {
    renderDeck([...makeCars("Japan", 10), ...makeCars("Italy", 5, 2)]);
    await waitForCover();
    fireEvent.click(screen.getByRole("button", { name: /^Japan 0/ }));
    expect(await screen.findByText("Pages 1 and 2 of 3", {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it("turns the page with the arrow keys", async () => {
    renderDeck([...makeCars("Japan", 10), ...makeCars("Italy", 5, 2)]);
    await waitForCover();
    fireEvent.keyDown(screen.getByRole("main"), { key: "ArrowLeft" });
    expect(await screen.findByText("Pages 1 and 2 of 3", {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it("opens a card to look at", async () => {
    renderDeck(makeCars("Italy", 5, 2));
    await waitForCover();
    fireEvent.click(screen.getByRole("button", { name: /Open card/ }));
    expect(screen.getByRole("dialog", { name: "Italy No2" })).toHaveTextContent("1992, Italy. Rare.");
  });

  describe("with several versions of a car", () => {
    const older = { ...CARD, id: "card-2", rarity: "common", earnedAt: "2026-11-02T12:00:00.000Z" } as const;
    const cars = makeCars("Italy", 5, 2).map((car) => (car.cards.length > 0 ? { ...car, cards: [CARD, older], versionCount: 5 } : car));

    async function openStack() {
      renderDeck(cars);
      await waitForCover();
      fireEvent.click(screen.getByRole("button", { name: /Open card/ }));
      return screen.getByRole("dialog");
    }

    it("counts them on the pocket", () => {
      renderDeck(cars);
      expect(screen.getByRole("button", { name: "Italy No2, 1992. 2 of 5 versions. Open card" })).toHaveTextContent("2 of 5");
    });

    it("counts cars, not versions, in the header", () => {
      renderDeck(cars);
      expect(screen.getByText(/of 5 cars/)).toHaveTextContent("1 of 5 cars");
    });

    it("opens the newest", async () => {
      expect(await openStack()).toHaveTextContent("Version 1 of 2. 3 more to find.");
    });

    it("shows the next version", async () => {
      const dialog = await openStack();
      fireEvent.click(screen.getByRole("button", { name: "Next version" }));
      expect(dialog).toHaveTextContent(/Earned Nov\D* 2/);
    });

    it("goes back round with the arrow keys", async () => {
      const dialog = await openStack();
      fireEvent.keyDown(dialog, { key: "ArrowLeft" });
      expect(dialog).toHaveTextContent("Version 2 of 2");
    });
  });

  it("doesn't count versions of a car with one photo", () => {
    renderDeck(makeCars("Italy", 5, 2));
    expect(screen.getByRole("button", { name: /Open card/ })).not.toHaveTextContent("1 of 1");
  });

  it("leads to the cards still to be chosen", () => {
    renderDeck(makeCars("Italy", 5, 2), { daily: "waiting" });
    expect(screen.getByRole("link", { name: /Choose them/ })).toHaveAttribute("href", "/deck/choose");
  });

  describe("without any cards", () => {
    it.each([
      ["open", "Play the daily", "/game?mode=daily"],
      ["waiting", "Choose your cards", "/deck/choose"],
    ] as const)("offers the next step when the daily is %s", (daily, name, href) => {
      renderDeck(makeCars("Italy", 5), { daily });
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    });

    it("explains when the daily is off", () => {
      renderDeck(makeCars("Italy", 5), { daily: "open", isDailyOn: false });
      expect(screen.queryByRole("link", { name: "Play the daily" })).not.toBeInTheDocument();
    });
  });
});
