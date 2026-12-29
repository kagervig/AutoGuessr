// @vitest-environment happy-dom
// Tests for the Car of the Day card and its details.
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { CarOfTheDayCard } from "./CarOfTheDayCard";

const DATA = {
  date: "2026-12-28",
  vehicle: { id: "v-1", make: "Renault", model: "twingo", displayModel: "Twingo" },
  image: { id: "i-1", filename: "twingo.jpg", url: "https://res.cloudinary.com/demo/image/upload/twingo.jpg" },
  trivia: { productionYears: "1993 to 2007", engine: "1.2 L", layout: null, regionalNames: null, funFacts: ["The rear bench slides."] },
};

async function openDetails(props = {}) {
  render(<CarOfTheDayCard data={DATA} isFound={false} {...props} />);
  await userEvent.click(screen.getByRole("button", { name: /Car of the day/ }));
  return within(screen.getByRole("dialog", { name: "Renault Twingo" }));
}

describe("CarOfTheDayCard", () => {
  beforeEach(() => localStorage.clear());

  it("offers the bonus while the car is unfound", () => {
    render(<CarOfTheDayCard data={DATA} isFound={false} />);
    expect(screen.getByRole("button", { name: /Car of the day/ })).toHaveTextContent("+1,000");
  });

  it("replaces the bonus with Found", () => {
    render(<CarOfTheDayCard data={DATA} isFound />);
    expect(screen.getByRole("button", { name: /Car of the day/ })).not.toHaveTextContent("+1,000");
  });

  it("shows the trivia", async () => {
    expect((await openDetails()).getByText("The rear bench slides.")).toBeInTheDocument();
  });

  it("leaves out facts it doesn't have", async () => {
    expect((await openDetails()).queryByText("Layout")).not.toBeInTheDocument();
  });

  it("opens without any trivia", async () => {
    expect((await openDetails({ data: { ...DATA, trivia: null } })).getByRole("link", { name: /past cars/ })).toBeInTheDocument();
  });

  it("closes again", async () => {
    await userEvent.click((await openDetails()).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
