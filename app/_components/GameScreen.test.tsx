// @vitest-environment happy-dom
import React from "react";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import GameScreen from "./GameScreen";

// One stable router, as in Next.js: a different object per render would reload the game.
const { mockRouter } = vi.hoisted(() => ({ mockRouter: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => mockRouter }));

// Render motion elements as plain HTML tags so animations don't interfere.
const MOTION_PROP_KEYS = new Set(["initial", "animate", "exit", "transition", "whileTap", "variants", "layout"]);
vi.mock("framer-motion", () => {
  function passthrough(tag: string) {
    return function MotionElement({ children, ...rest }: React.HTMLAttributes<HTMLElement> & Record<string, unknown>) {
      const htmlProps = Object.fromEntries(Object.entries(rest).filter(([k]) => !MOTION_PROP_KEYS.has(k)));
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
    AnimatePresence: ({
      children,
    }: {
      children: React.ReactNode;
      mode?: string;
    }) => <React.Fragment>{children}</React.Fragment>,
  };
});

// Bypass the scoring intro so the game starts immediately.
vi.mock("@/app/components/ui/ScoringIntro", () => ({
  ScoringIntro: () => null,
  shouldShowIntro: () => false,
}));

vi.mock("@/app/components/ui/Tachometer", () => ({
  Tachometer: () => null,
}));

// Render a minimal Next button so between-round navigation works in tests.
vi.mock("./RoundResult", () => ({
  RoundResult: ({ onNext }: { onNext: () => void }) => (
    <button onClick={onNext}>Next</button>
  ),
}));

// ─── Fixture ──────────────────────────────────────────────────────────────────

const ROUND_ID = "round-1";
const ROUND_ID_2 = "round-2";
const TIME_LIMIT_MS = 10_000;

const GAME_DATA = {
  gameId: "game-1",
  rounds: [
    {
      roundId: ROUND_ID,
      sequenceNumber: 1,
      imageId: "img-1",
      imageUrl: "https://example.com/car.jpg",
    },
  ],
  easyChoices: {
    [ROUND_ID]: [
      { vehicleId: "v1", label: "Toyota Supra" },
      { vehicleId: "v2", label: "Honda Civic" },
    ],
  },
  timeLimitMs: TIME_LIMIT_MS,
};

const GAME_DATA_TWO_ROUNDS = {
  gameId: "game-2",
  rounds: [
    {
      roundId: ROUND_ID,
      sequenceNumber: 1,
      imageId: "img-1",
      imageUrl: "https://example.com/car1.jpg",
    },
    {
      roundId: ROUND_ID_2,
      sequenceNumber: 2,
      imageId: "img-2",
      imageUrl: "https://example.com/car2.jpg",
    },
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
  timeLimitMs: TIME_LIMIT_MS,
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("GameScreen timer race condition", () => {
  beforeEach(() => {
    vi.useFakeTimers();

    // vi.useFakeTimers() corrupts happy-dom's localStorage — restore a working implementation.
    const store: Record<string, string> = {};
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, val: string) => { store[key] = val; },
      removeItem: (key: string) => { delete store[key]; },
      clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
    });

    // Auto-fire onload when src is set so useGameLoader's image preloading
    // resolves immediately and the game UI renders in tests.
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        private _src = "";

        get src() {
          return this._src;
        }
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

  it("sends only one /api/guess request when the timer fires while a user answer is in flight", async () => {
    let guessCallCount = 0;

    // Hold the guess response open so the timer can fire while the fetch is
    // still in-flight — this is the window where the race condition occurs.
    let releaseGuess!: () => void;
    const guessHeld = new Promise<void>((resolve) => {
      releaseGuess = resolve;
    });

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.startsWith("/api/game")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(GAME_DATA),
        } as Response);
      }
      if (url === "/api/flags") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({}),
        } as Response);
      }
      if (url === "/api/guess") {
        guessCallCount++;
        return guessHeld.then(
          () =>
            ({
              ok: true,
              status: 200,
              json: () =>
                Promise.resolve({
                  makeMatch: true,
                  modelMatch: true,
                  pointsEarned: 500,
                  vehicle: { make: "Toyota", model: "Supra", year: 1994 },
                }),
            }) as unknown as Response,
        );
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });

    render(<GameScreen mode="easy" username="test" filter="" />);

    // Flush the initial /api/game and /api/flags fetches.
    await act(async () => {
      await Promise.resolve();
    });

    // The choice buttons should now be visible.
    const choice = screen.getByText("Toyota Supra");

    // User clicks an answer — starts a /api/guess fetch that won't resolve yet.
    await act(async () => {
      fireEvent.click(choice);
    });

    expect(guessCallCount).toBe(1);

    // Timer expires while the user's guess is still in flight — this is where
    // the race condition fires a second /api/guess call.
    await act(async () => {
      vi.advanceTimersByTime(TIME_LIMIT_MS);
    });

    // Only one /api/guess call should ever be made per round.
    expect(guessCallCount).toBe(1);

    // Clean up the held promise so the test doesn't leak.
    releaseGuess();
  });

  it("sends only one /api/guess request when the user clicks while the timer's fetch is in flight", async () => {
    let guessCallCount = 0;

    // Hold the timeout's fetch open so the user click races against it
    // before it resolves — the reverse of the first test.
    let releaseGuess!: () => void;
    const guessHeld = new Promise<void>((resolve) => {
      releaseGuess = resolve;
    });

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.startsWith("/api/game")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(GAME_DATA),
        } as Response);
      }
      if (url === "/api/flags") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({}),
        } as Response);
      }
      if (url === "/api/guess") {
        guessCallCount++;
        return guessHeld.then(
          () =>
            ({
              ok: true,
              status: 200,
              json: () =>
                Promise.resolve({
                  makeMatch: false,
                  modelMatch: false,
                  pointsEarned: 0,
                  vehicle: { make: "Honda", model: "Civic", year: 2020 },
                }),
            }) as unknown as Response,
        );
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });

    render(<GameScreen mode="easy" username="test" filter="" />);

    await act(async () => {
      await Promise.resolve();
    });

    // Timer fires first — handleTimeout claims hasSubmittedRef and starts its fetch.
    await act(async () => {
      vi.advanceTimersByTime(TIME_LIMIT_MS);
    });

    expect(guessCallCount).toBe(1);

    // User clicks a choice while the timeout's fetch is still in flight.
    const choice = screen.getByText("Toyota Supra");
    await act(async () => {
      fireEvent.click(choice);
    });

    // The click should have been blocked by hasSubmittedRef.
    expect(guessCallCount).toBe(1);

    releaseGuess();
  });

  it("accepts a submission in the second round after the first round completes", async () => {
    let guessCallCount = 0;

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.startsWith("/api/game")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(GAME_DATA_TWO_ROUNDS),
        } as Response);
      }
      if (url === "/api/flags") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({}),
        } as Response);
      }
      if (url === "/api/guess") {
        guessCallCount++;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              makeMatch: true,
              modelMatch: true,
              pointsEarned: 500,
              vehicle: { make: "Toyota", model: "Supra", year: 1994 },
            }),
        } as unknown as Response);
      }
      return Promise.reject(new Error(`Unexpected fetch: ${url}`));
    });

    render(<GameScreen mode="easy" username="test" filter="" />);

    await act(async () => {
      await Promise.resolve();
    });

    // Submit round 1 and let the fetch resolve.
    await act(async () => {
      fireEvent.click(screen.getByText("Toyota Supra"));
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(guessCallCount).toBe(1);

    // Advance to round 2.
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    });

    // Submit round 2 — hasSubmittedRef must have been reset or this is silently blocked.
    await act(async () => {
      fireEvent.click(screen.getByText("Ford Mustang"));
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(guessCallCount).toBe(2);
  });
});

describe("GameScreen replay and leaving", () => {
  let gameRequests: number;

  beforeEach(() => {
    gameRequests = 0;
    vi.stubGlobal("Image", class { onload: (() => void) | null = null; set src(val: string) { if (val) Promise.resolve().then(() => this.onload?.()); } });
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    global.fetch = vi.fn((url: string) => {
      if (url.startsWith("/api/game")) gameRequests++;
      const body = url.startsWith("/api/game") ? GAME_DATA
        : url === "/api/guess" ? { makeMatch: true, modelMatch: true, pointsEarned: 0, vehicle: { make: "Toyota", model: "Supra", year: 1994 } }
        : {};
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response);
    }) as never;
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  async function finishPractice() {
    render(<GameScreen mode="practice" username="" filter="" />);
    fireEvent.click(await screen.findByText("Toyota Supra"));
    fireEvent.click(await screen.findByRole("button", { name: "Next" }));
    fireEvent.click(await screen.findByRole("button", { name: "Play Again" }));
  }

  it("returns to the first round when Garage is played again", async () => {
    await finishPractice();
    expect(await screen.findByRole("button", { name: /Toyota Supra/ })).toBeEnabled();
  });

  it("loads another game when Garage is played again", async () => {
    await finishPractice();
    await screen.findByText("Toyota Supra");
    expect(gameRequests).toBe(2);
  });

  it("keeps the round when leaving is cancelled", async () => {
    render(<GameScreen mode="easy" username="" filter="" />);
    fireEvent.click(await screen.findByRole("button", { name: "Home" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep Playing" }));
    expect(screen.getByText("Toyota Supra")).toBeInTheDocument();
  });

  it("shows the time left in the round", async () => {
    render(<GameScreen mode="easy" username="" filter="" />);
    expect(await screen.findByRole("timer")).toHaveTextContent("10s");
  });
});
