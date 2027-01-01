// Tests that a deck card gives the card design everything it prints.
// @vitest-environment happy-dom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getDesign } from "./designs";
import { DeckCard } from "./DeckCard";

vi.mock("./designs", () => ({
  PHOTO_SIZES: "240px",
  getDesign: vi.fn(() => ({ element: document.createElement("div"), card: Promise.resolve(null) })),
}));
vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });

const stats = { powerHp: 210, topSpeedKmh: 245, zeroTo100: 5.8, weightKg: 1075, marketValueUsd: 1_200_000, numberBuilt: 1580 };

describe("DeckCard", () => {
  it("draws the design with the car's stats", () => {
    const vehicle = { make: "Porsche", model: "911", year: 1973, countryOfOrigin: "Germany", rarity: "rare" as const, stats };

    render(<DeckCard card={{ vehicle, imageUrl: "/car.jpg" }} cardNumber={1} cardCount={1} />);

    expect(getDesign).toHaveBeenCalledWith(expect.objectContaining({ vehicle: expect.objectContaining({ stats }) }));
  });
});
