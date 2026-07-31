// @vitest-environment happy-dom
// Tests for the SurvivalScreen component — loading, error, and answer-submission flows.
import React from "react";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import SurvivalScreen from "./SurvivalScreen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const MOTION_PROP_KEYS = new Set([
  "initial", "animate", "exit", "transition", "whileTap", "variants", "layout",
]);
vi.mock("framer-motion", () => {
  function passthrough(tag: string) {
    return function MotionElement({
      children,
      ...rest
    }: React.HTMLAttributes<HTMLElement> & Record<string, unknown>) {
      const htmlProps = Object.fromEntries(
        Object.entries(rest).filter(([k]) => !MOTION_PROP_KEYS.has(k)),
      );
      return React.createElement(tag, htmlProps, children as React.ReactNode);
    };
  }
  return {
    motion: {
      div: passthrough("div"),
      button: passthrough("button"),
      img: passthrough("img"),
      span: passthrough("span"),
    },
    AnimatePresence: ({ children }: { children: React.ReactNode }) => (
      <React.Fragment>{children}</React.Fragment>
    ),
  };
});

vi.mock("@/app/components/ui/Tachometer", () => ({
  Tachometer: () => <div data-testid="tachometer" />,
}));

vi.mock("./RoundResult", () => ({
  RoundResult: ({ onNext }: { onNext: () => void }) => (
    <button onClick={onNext}>Next</button>
  ),
}));

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ROUND_ID = "round-1";
const ROUND_ID_2 = "round-2";

const GAME_DATA = {
  gameId: "game-survival-1",
  rounds: [
    { roundId: ROUND_ID, sequenceNumber: 1, imageId: "img-1", imageUrl: "https://example.com/car1.jpg" },
    { roundId: ROUND_ID_2, sequenceNumber: 2, imageId: "img-2", imageUrl: "https://example.com/car2.jpg" },
  ],
  easyChoices: {
    [ROUND_ID]: [
      { vehicleId: "v1", label: "Toyota Supra" },
      { vehicleId: "v2", label: "Honda Civic" },
    ],
    [ROUND_ID_2]: [
      { vehicleId: "v3", label: "Ford Mustang" },
      { vehicleId: "v4", label: "Dodge Challenger" },
    ],
  },
};

const GUESS_CORRECT = {
  makeMatch: true,
  modelMatch: true,
  pointsEarned: 750,
  survivalMultiplier: 1.1,
  livesRemaining: 1,
  gameOver: false,
  rareFindBonus: 0,
  vehicle: { make: "Toyota", model: "Supra", year: 1994 },
};

const NEXT_ROUND_DATA = {
  roundId: "round-3",
  sequenceNumber: 3,
  imageId: "img-3",
  imageUrl: "https://example.com/car3.jpg",
  easyChoices: {
    "round-3": [
      { vehicleId: "v5", label: "Mazda RX-7" },
      { vehicleId: "v6", label: "Subaru Impreza" },
    ],
  },
  proBonus: 0,
};

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("SurvivalScreen", () => {
  beforeEach(() => {
    vi.useFakeTimers();

    const store: Record<string, string> = {};
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, val: string) => { store[key] = val; },
      removeItem: (key: string) => { delete store[key]; },
      clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
    });

    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        private _src = "";
        get src() { return this._src; }
        set src(val: string) {
          this._src = val;
          if (val) Promise.resolve().then(() => this.onload?.());
        }
      },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows a loading spinner while the game is being fetched", () => {
    global.fetch = vi.fn().mockReturnValue(new Promise(() => {}));
    render(<SurvivalScreen username="kristina" />);
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.queryByText("Toyota Supra")).not.toBeInTheDocument();
  });

  it("shows an error message when the game API returns an error", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: "Survival mode is not available" }),
    } as Response);

    render(<SurvivalScreen username="kristina" />);
    await act(async () => { await Promise.resolve(); });

    expect(screen.getByText("Survival mode is not available")).toBeInTheDocument();
  });

  it("renders the first round choices after the game loads", async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.startsWith("/api/game")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(GAME_DATA) } as Response);
      }
      if (url.startsWith("/api/survival/next")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(NEXT_ROUND_DATA),
        } as Response);
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });

    render(<SurvivalScreen username="kristina" />);
    await act(async () => { await Promise.resolve(); });

    expect(screen.getByText("Toyota Supra")).toBeInTheDocument();
    expect(screen.getByText("Honda Civic")).toBeInTheDocument();
  });

  it("submits the answer and reveals the result when a choice is selected", async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.startsWith("/api/game")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(GAME_DATA) } as Response);
      }
      if (url.startsWith("/api/survival/next")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(NEXT_ROUND_DATA) } as Response);
      }
      if (url === "/api/guess") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(GUESS_CORRECT),
        } as Response);
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });

    render(<SurvivalScreen username="kristina" />);
    await act(async () => { await Promise.resolve(); });

    await act(async () => { fireEvent.click(screen.getByText("Toyota Supra")); });
    await act(async () => { await Promise.resolve(); });

    // RoundResult (mocked as "Next" button) should now be visible
    expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
  });

  it("sends only one guess per round even if a choice and the timer fire simultaneously", async () => {
    let guessCallCount = 0;

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.startsWith("/api/game")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(GAME_DATA) } as Response);
      }
      if (url.startsWith("/api/survival/next")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(NEXT_ROUND_DATA) } as Response);
      }
      if (url === "/api/guess") {
        guessCallCount++;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(GUESS_CORRECT),
        } as Response);
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });

    render(<SurvivalScreen username="kristina" />);
    await act(async () => { await Promise.resolve(); });

    await act(async () => { fireEvent.click(screen.getByText("Toyota Supra")); });
    // Timer fires while guess is in flight
    await act(async () => { vi.advanceTimersByTime(30_000); });

    expect(guessCallCount).toBe(1);
  });
});
