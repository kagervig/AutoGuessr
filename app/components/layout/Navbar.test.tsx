// @vitest-environment happy-dom
// Tests for the deck's place in the menu.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Navbar } from "./Navbar";

vi.mock("@/app/_hooks/useProfile", () => ({ useProfile: () => ({ progress: { level: 7 }, avatarId: "alloy-rim" }) }));

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ count: 18, today: "open", newest: [] }) });
});

describe("Navbar", () => {
  it("lists My Deck first, with how many cards are in it", async () => {
    render(<Navbar />);
    await screen.findByRole("link", { name: "My deck, 18 cards" });
    expect(screen.getAllByRole("link")[1]).toHaveTextContent("MY DECK18");
  });

  it("lists My Deck first in the phone menu", async () => {
    render(<Navbar />);
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = document.getElementById("mobile-nav");
    if (!menu) throw new Error("The menu didn't open");
    expect((await within(menu).findAllByRole("link"))[0]).toHaveTextContent("MY DECK18");
  });

  it("shows the player's level beside their profile", () => {
    render(<Navbar />);
    expect(screen.getByRole("link", { name: /PROFILE/ })).toHaveTextContent("Level 7");
  });

  it("keeps the deck one tap away on a phone", async () => {
    render(<Navbar />);
    expect(await screen.findByRole("link", { name: "My deck, 18 cards" })).toHaveAttribute("href", "/deck");
  });
});
