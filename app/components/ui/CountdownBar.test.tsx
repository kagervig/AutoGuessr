// @vitest-environment happy-dom
// Tests for the CountdownBar clock.
import { render, screen, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { CountdownBar } from "./CountdownBar";

const DURATION_MS = 15_000;

function renderBar(isRunning = true) {
  const startRef = { current: Date.now() };
  return render(<CountdownBar label="Time left" durationMs={DURATION_MS} startRef={startRef} isRunning={isRunning} />);
}

describe("CountdownBar", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("shows the full time at the start", () => {
    renderBar();
    expect(screen.getByRole("timer")).toHaveTextContent("Time left15s");
  });

  it("counts down while running", () => {
    renderBar();
    act(() => { vi.advanceTimersByTime(5_000); });
    expect(screen.getByRole("timer")).toHaveTextContent("10s");
  });

  it("stops at zero", () => {
    renderBar();
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.getByRole("timer")).toHaveTextContent("Time left0s");
  });

  it("holds still when not running", () => {
    renderBar(false);
    act(() => { vi.advanceTimersByTime(5_000); });
    expect(screen.getByRole("timer")).toHaveTextContent("15s");
  });

  it("announces the last five seconds", () => {
    renderBar();
    act(() => { vi.advanceTimersByTime(10_500); });
    expect(screen.getByRole("status")).toHaveTextContent("5 seconds left");
  });
});
