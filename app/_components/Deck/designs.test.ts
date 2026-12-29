// @vitest-environment happy-dom
// Tests for how many finished card designs are kept.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getDesign, releaseDesigns } from "./designs";

const getCard = (cardNumber: number) => getDesign({
  vehicle: { make: "Fiat", model: "Panda", year: 1980, countryOfOrigin: "Italy", rarity: "common" },
  imageUrl: "/panda.jpg", cardNumber, cardCount: 9,
});

beforeEach(() => {
  // The browser never finishes loading the photo, so nothing is drawn.
  vi.stubGlobal("Image", class { decode = () => new Promise(() => {}); });
});

afterEach(() => {
  document.body.replaceChildren();
  releaseDesigns(0);
  vi.unstubAllGlobals();
});

it("keeps a design for the next time its card is shown", () => {
  expect(getCard(1)).toBe(getCard(1));
});

it("lets go of the design used longest ago", () => {
  const oldest = getCard(1);
  getCard(2);
  releaseDesigns(1);
  expect(getCard(1)).not.toBe(oldest);
});

it("counts a design as used each time it is asked for", () => {
  const first = getCard(1);
  getCard(2);
  getCard(1);
  releaseDesigns(1);
  expect(getCard(1)).toBe(first);
});

it("never lets go of a design that is on the page", () => {
  const shown = getCard(1);
  document.body.append(shown.element);
  getCard(2);
  releaseDesigns(0);
  expect(getCard(1)).toBe(shown);
});
