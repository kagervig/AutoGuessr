// @vitest-environment happy-dom
// Tests for Rookie, Standard and Hardcore played as a pack of trading cards.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import GameScreen from ".";

const { mockRouter } = vi.hoisted(() => ({ mockRouter: { push: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => mockRouter }));
// The page can't load scripts here, so the card designs never arrive and the plain finished cards are used.
vi.mock("../DailyPack/card-engine", () => ({ loadCardEngine: () => new Promise(() => {}) }));
// The canvas has no drawing support here. RevealCanvas is covered by RoundImage.test.tsx.
vi.mock("./RevealCanvas", () => ({ RevealCanvas: () => <canvas data-testid="reveal" /> }));
vi.mock("../RulePack/dismissal", () => ({
  shouldAutoOpenRules: () => false,
  isRulesHidden: () => false,
  setRulesHidden: () => {},
}));

const TIME_LIMIT_MS = 15_000;
const CHOICES = [{ vehicleId: "v1", label: "Toyota Supra" }, { vehicleId: "v2", label: "Honda NSX" }];
const GAME = {
  gameId: "g-1",
  rounds: [1, 2].map((n) => ({
    roundId: `round-${n}`,
    sequenceNumber: n,
    imageId: `img-${n}`,
    imageUrl: `https://img.test/car-${n}.jpg`,
  })),
  easyChoices: { "round-1": CHOICES, "round-2": CHOICES },
  makes: ["Toyota"],
  timeLimitMs: TIME_LIMIT_MS,
};
const VEHICLE = { make: "Toyota", model: "Supra", year: 1993, countryOfOrigin: "Japan", rarity: "rare" };
const HIT = { makeMatch: true, modelMatch: true, pointsEarned: 750, makePoints: 400, modelPoints: 300, timeBonus: 50, vehicle: VEHICLE };
const PARTIAL = { ...HIT, modelMatch: false, pointsEarned: 400, modelPoints: 0, timeBonus: 0 };

function mockApi(guessReply: object, game: object = GAME) {
  global.fetch = vi.fn((input: string) => {
    const path = input.split("?")[0];
    const bodies: Record<string, object> = { "/api/game": game, "/api/guess": guessReply };
    const body = bodies[path] ?? (path.startsWith("/api/models") ? { models: ["Supra"] } : {});
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response);
  }) as never;
}

async function pass(ms: number) {
  const stepMs = 100;
  for (let t = 0; t < ms; t += stepMs) await act(() => vi.advanceTimersByTimeAsync(stepMs));
}

async function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
  await pass(100);
}

async function start(mode: string) {
  render(<GameScreen mode={mode} username="test" />);
  await pass(200);
}

async function openPack(mode: string) {
  await start(mode);
  screen.getAllByAltText(/The car on card/).forEach((photo) => fireEvent.load(photo));
  await click("Open the pack");
  await pass(12_000);
}

function getGuesses() {
  return vi.mocked(global.fetch).mock.calls
    .filter(([url]) => url === "/api/guess")
    .map(([, init]) => JSON.parse(init!.body as string));
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance", "requestAnimationFrame", "cancelAnimationFrame"],
  });
  localStorage.clear();
  // Lets the game's first photo "load" at once, so the loading screen gives way.
  vi.stubGlobal("Image", class {
    onload: (() => void) | null = null;
    set src(_: string) { setTimeout(() => this.onload?.(), 0); }
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("opening the pack", () => {
  it.each(["Enter", " "])("opens from the keyboard with %j", async (key) => {
    mockApi(HIT);
    await start("easy");
    screen.getAllByAltText(/The car on card/).forEach((photo) => fireEvent.load(photo));
    fireEvent.keyDown(screen.getByRole("button", { name: "Open the pack" }), { key });
    await pass(12_000);
    expect(screen.getByRole("button", { name: /Toyota Supra/ })).toBeInTheDocument();
  });

  it("asks for a tap, not a gesture", async () => {
    mockApi(HIT);
    await start("easy");
    expect(screen.getByText("Tap the pack to start")).toBeInTheDocument();
  });
});

describe.each(["easy", "standard", "hardcore"])("%s as cards", (mode) => {
  it("starts with a sealed pack and no clock", async () => {
    mockApi(HIT);
    await start(mode);
    expect(screen.getByRole("button", { name: "Open the pack" })).toBeInTheDocument();
    await pass(TIME_LIMIT_MS * 2);
    expect(getGuesses()).toEqual([]);
  });
});

describe("Rookie as cards", () => {
  it("shows the four answers once the card is turned over", async () => {
    mockApi(HIT);
    await openPack("easy");
    expect(screen.getByRole("button", { name: /Honda NSX/ })).toBeEnabled();
  });

  it("fills in the card and moves to the next one", async () => {
    mockApi(HIT);
    await openPack("easy");
    await click(/Toyota Supra/);
    await pass(6000);
    expect(screen.getByText("From")).toBeInTheDocument();
    expect(screen.getByText(/750 points/)).toBeInTheDocument();
    await click("Next");
    await pass(4000);
    expect(screen.getAllByText("Card 2 of 2").length).toBeGreaterThan(0);
    await click(/Toyota Supra/);
    expect(getGuesses().map((g) => g.roundId)).toEqual(["round-1", "round-2"]);
  });

  it("gives up with no answer", async () => {
    mockApi({ ...PARTIAL, makeMatch: false, pointsEarned: 0, makePoints: 0 });
    await openPack("easy");
    await click("Give Up");
    await pass(3000);
    expect(screen.getByText("You gave up")).toBeInTheDocument();
    expect(getGuesses()).toMatchObject([{ rawInput: "" }]);
  });

  it("sends an empty answer when time runs out", async () => {
    mockApi({ ...PARTIAL, makeMatch: false, pointsEarned: 0, makePoints: 0 });
    await openPack("easy");
    await pass(TIME_LIMIT_MS);
    expect(getGuesses()).toMatchObject([{ rawInput: "" }]);
  });
});

describe("typed answers as cards", () => {
  async function typeAnswer() {
    fireEvent.change(screen.getByRole("combobox", { name: "Make" }), { target: { value: "Toyota" } });
    await pass(500);
    fireEvent.change(screen.getByRole("combobox", { name: "Model" }), { target: { value: "Supra" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Year" }), { target: { value: "1993" } });
    await click("Submit");
  }

  it("sends the make, model and year", async () => {
    mockApi(HIT);
    await openPack("standard");
    await typeAnswer();
    expect(getGuesses()).toMatchObject([{ guessedMake: "Toyota", guessedModel: "Supra", guessedYear: 1993 }]);
  });

  it("shows the points for a partly right answer on a missed card", async () => {
    mockApi(PARTIAL);
    await openPack("standard");
    await typeAnswer();
    await pass(3000);
    expect(screen.getByText("1993 Toyota Supra")).toBeInTheDocument();
    expect(screen.getByText(/400 points: make/)).toBeInTheDocument();
  });

  it("covers the Hardcore photo while the car is unknown", async () => {
    const reveal = { type: "tiles", settings: { motion: "stepped", path: "fixed", stepSeconds: 5, stepCount: 4 } };
    mockApi(HIT, { ...GAME, rounds: GAME.rounds.map((round) => ({ ...round, reveal })) });
    await openPack("hardcore");
    // The card in play clears step by step, and the one waiting stays black.
    expect(screen.getAllByTestId("reveal")).toHaveLength(1);
    expect(screen.getAllByTestId("reveal-pending")).toHaveLength(1);
  });
});

describe("a round as cards", () => {
  // Leaves every guess unanswered, or answers each with the given status.
  function mockGuess(status?: number) {
    mockApi(HIT);
    const reply = vi.mocked(global.fetch).getMockImplementation()!;
    vi.mocked(global.fetch).mockImplementation((input, init) => {
      if (input !== "/api/guess") return reply(input, init);
      if (!status) return new Promise<Response>(() => {});
      return Promise.resolve({ ok: status === 200, status, json: () => Promise.resolve(HIT) } as Response);
    });
  }

  it("shows the time left once the card is turned over", async () => {
    mockApi(HIT);
    await openPack("easy");
    const before = screen.getByRole("timer").textContent;
    await pass(2000);
    expect(screen.getByRole("timer").textContent).not.toBe(before);
  });

  it("sends one guess when time runs out while an answer is in flight", async () => {
    mockGuess();
    await openPack("easy");
    await click(/Toyota Supra/);
    await pass(TIME_LIMIT_MS);
    expect(getGuesses()).toHaveLength(1);
  });

  it("sends one guess when an answer is clicked after time has run out", async () => {
    mockGuess();
    await openPack("easy");
    await pass(TIME_LIMIT_MS);
    await click(/Toyota Supra/);
    expect(getGuesses()).toMatchObject([{ rawInput: "" }]);
  });

  it("offers to send an answer again when it didn't arrive", async () => {
    mockGuess(500);
    await openPack("easy");
    await click(/Toyota Supra/);
    await click("Try Again");
    expect(getGuesses()).toHaveLength(2);
  });

  it("starts a new pack when a lost session is replayed", async () => {
    mockGuess(401);
    await openPack("easy");
    await click(/Toyota Supra/);
    await click("Start Another Game");
    await pass(500);
    expect(screen.getByRole("button", { name: "Open the pack" })).toBeInTheDocument();
    expect(vi.mocked(global.fetch).mock.calls.filter(([url]) => String(url).startsWith("/api/game?"))).toHaveLength(2);
  });

  it("keeps the round when leaving is cancelled", async () => {
    mockApi(HIT);
    await openPack("easy");
    await click("Home");
    await click("Keep Playing");
    expect(screen.getByRole("button", { name: /Toyota Supra/ })).toBeEnabled();
  });
});
