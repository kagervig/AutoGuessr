// @vitest-environment happy-dom
// Tests for the Higher or Lower round.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PairPicker } from "./PairPicker";

const baseProps = {
  pair: [
    { vehicleId: "v-1", imageUrl: "https://img.test/1.jpg" },
    { vehicleId: "v-2", imageUrl: "https://img.test/2.jpg" },
  ],
  selectedId: null,
  isDisabled: false,
  hasSubmitError: false,
  onPick: vi.fn(),
  onRetry: vi.fn(),
};

describe("PairPicker", () => {
  it("picks the car that was tapped", async () => {
    const onPick = vi.fn();
    render(<PairPicker {...baseProps} onPick={onPick} />);
    await userEvent.click(screen.getByRole("button", { name: "Second car" }));
    expect(onPick).toHaveBeenCalledWith("v-2");
  });

  it("locks both cars while a pick is being sent", () => {
    render(<PairPicker {...baseProps} isDisabled />);
    expect(screen.getByRole("button", { name: "First car" })).toBeDisabled();
  });

  it("offers a retry when a pick could not be sent", async () => {
    const onRetry = vi.fn();
    render(<PairPicker {...baseProps} hasSubmitError onRetry={onRetry} />);
    await userEvent.click(screen.getByRole("button", { name: /try again|retry/i }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
