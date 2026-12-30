// @vitest-environment happy-dom
// Tests for the picture on the back of every card.
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CardBack } from "./CardBack";

it("loads before the card is turned over, so the back is never blank", () => {
  render(<CardBack />);
  expect(screen.getByRole("presentation", { hidden: true })).toHaveAttribute("loading", "eager");
});

it("shows the card back design", () => {
  render(<CardBack />);
  expect(decodeURIComponent(screen.getByRole("presentation", { hidden: true }).getAttribute("src") ?? "")).toContain("/card-back.webp");
});
