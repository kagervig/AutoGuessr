// @vitest-environment happy-dom
// Tests for DailyChallengeScreen: opening the pack, playing its cards, resuming and returning to a finished result.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import DailyChallengeScreen from "./DailyChallengeScreen";

// The end of the daily asks for these. DailyCompletionScreen.test.tsx covers what it does with them.
vi.mock("@/app/_hooks/useDeckStatus", () => ({ useDeckStatus: () => null }));
const PICKS_REPLY = { ok: false, body: { error: "No cards" } };

const { mockPush, mockRouter } = vi.hoisted(() => {
  const mockPush = vi.fn();
  return { mockPush, mockRouter: { push: mockPush } };
});
vi.mock("next/navigation", () => ({ useRouter: () => mockRouter }));
// The page can't load scripts here, so the card designs never arrive and the plain finished cards are used.
vi.mock("./DailyPack/card-engine", () => ({ loadCardEngine: () => new Promise(() => {}) }));

const SESSION = {
  sessionId: "s-1",
  date: "2025-01-01",
  roundScores: [] as number[],
  rounds: [0, 1].map((i) => ({
    roundIndex: i,
    imageId: `img-${i}`,
    imageUrl: `https://img.test/car-${i}.jpg`,
    distractors: [{ vehicleId: "v-1", label: "Toyota Supra" }, { vehicleId: "v-2", label: "Honda NSX" }],
    bonusFlags: { isHardcore: false, isCotd: false, isRareFind: false },
  })),
};
const VEHICLE = { make: "Toyota", model: "Supra", year: 1993, countryOfOrigin: "Japan", rarity: "rare" };
const MISS = { correct: false, correctVehicleId: "v-1", vehicle: VEHICLE, score: 0, bonusesEarned: [], isFinal: false };
const HIT = { ...MISS, correct: true, score: 1190 };
const FINAL_HIT = { ...HIT, isFinal: true, totalScore: 2380, rank: 1, totalPlayers: 1, topPercent: 100 };
const SESSION_URL = "/api/daily-challenge/session";
const GUESS_URL = "/api/daily-challenge/guess";

type Reply = { ok?: boolean; body: unknown };

function mockApi(replies: Record<string, Reply | Reply[]>) {
  global.fetch = vi.fn((input: string) => {
    const path = input.split("?")[0];
    const entry = path === "/api/daily-challenge/cards" ? PICKS_REPLY : replies[path];
    const reply = Array.isArray(entry) ? entry.shift() : entry;
    if (!reply) return Promise.reject(new Error(`Unexpected fetch: ${input}`));
    return Promise.resolve({ ok: reply.ok ?? true, json: () => Promise.resolve(reply.body) } as Response);
  }) as never;
}

// Runs the clock in steps, so that animations, promises and React updates can hand over to each other.
async function pass(ms: number) {
  const stepMs = 100;
  for (let t = 0; t < ms; t += stepMs) await act(() => vi.advanceTimersByTimeAsync(stepMs));
}

function loadPhotos() {
  screen.getAllByAltText(/The car on card/).forEach((photo) => fireEvent.load(photo));
}

async function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
  await pass(100);
}

async function openPack() {
  render(<DailyChallengeScreen />);
  await pass(100);
  loadPhotos();
  await click("Open it for me");
  await pass(12_000);
}

async function resumeSecondCard() {
  render(<DailyChallengeScreen />);
  await pass(100);
  loadPhotos();
  await pass(2000);
}

function getGuesses() {
  return vi.mocked(global.fetch).mock.calls
    .filter(([url]) => url === GUESS_URL)
    .map(([, init]) => JSON.parse(init!.body as string));
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance", "requestAnimationFrame", "cancelAnimationFrame"],
  });
  mockPush.mockReset();
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("DailyChallengeScreen", () => {
  describe("with a sealed pack", () => {
    beforeEach(() => mockApi({ [SESSION_URL]: { body: SESSION }, [GUESS_URL]: { body: HIT } }));

    it("hides the answers until the pack is open", async () => {
      render(<DailyChallengeScreen />);
      await pass(1000);
      expect(screen.queryByRole("button", { name: /Honda NSX/ })).not.toBeInTheDocument();
    });

    it("does not run the clock while the pack is sealed", async () => {
      render(<DailyChallengeScreen />);
      await pass(40_000);
      expect(getGuesses()).toEqual([]);
    });

    it.each([0, 0.2, 0.4, 0.6, 0.8])("deals the first card when opened without a gesture (opening %d)", async (random) => {
      vi.spyOn(Math, "random").mockReturnValue(random);
      await openPack();
      expect(screen.getByRole("button", { name: /Honda NSX/ })).toBeInTheDocument();
    });

    it("waits for a slow photo before showing the answers", async () => {
      render(<DailyChallengeScreen />);
      await pass(100);
      await click("Open it for me");
      await pass(12_000);
      expect(screen.queryByRole("button", { name: /Honda NSX/ })).not.toBeInTheDocument();
    });
  });

  it("does not name the car before the player answers", async () => {
    mockApi({ [SESSION_URL]: { body: { ...SESSION, roundScores: [700] } } });
    await resumeSecondCard();
    expect(screen.getByRole("button", { name: /Look closer/ })).not.toHaveTextContent(/Toyota|Supra/);
  });

  it("fills in the finished card after a right answer", async () => {
    mockApi({ [SESSION_URL]: { body: { ...SESSION, roundScores: [700] } }, [GUESS_URL]: { body: FINAL_HIT } });
    await resumeSecondCard();
    await click(/Toyota Supra/);
    await pass(3000);
    expect(screen.getByText("1993")).toBeInTheDocument();
  });

  it("announces the answer after Give Up", async () => {
    mockApi({ [SESSION_URL]: { body: { ...SESSION, roundScores: [700] } }, [GUESS_URL]: { body: MISS } });
    await resumeSecondCard();
    await click("Give Up");
    expect(screen.getByText("Miss. The answer is Toyota Supra.")).toBeInTheDocument();
  });

  it("ends the round when the time runs out", async () => {
    mockApi({ [SESSION_URL]: { body: { ...SESSION, roundScores: [700] } }, [GUESS_URL]: { body: MISS } });
    await resumeSecondCard();
    await pass(31_000);
    expect(screen.getByText("Out of time")).toBeInTheDocument();
  });

  it("keeps the clock running while the player looks closer", async () => {
    mockApi({ [SESSION_URL]: { body: { ...SESSION, roundScores: [700] } }, [GUESS_URL]: { body: MISS } });
    await resumeSecondCard();
    fireEvent.keyDown(screen.getByRole("button", { name: /Look closer/ }), { key: "Enter" });
    await pass(31_000);
    expect(getGuesses()).toHaveLength(1);
  });

  it("returns from a closer look to the answers", async () => {
    mockApi({ [SESSION_URL]: { body: { ...SESSION, roundScores: [700] } } });
    await resumeSecondCard();
    fireEvent.keyDown(screen.getByRole("button", { name: /Look closer/ }), { key: "Enter" });
    await pass(1000);
    await click("Back to the answers");
    expect(screen.getByRole("button", { name: "Give Up" })).toBeInTheDocument();
  });

  it("offers a retry when an answer can't be submitted", async () => {
    mockApi({
      [SESSION_URL]: { body: { ...SESSION, roundScores: [700] } },
      [GUESS_URL]: [{ ok: false, body: {} }, { body: MISS }],
    });
    await resumeSecondCard();
    await click(/Honda NSX/);
    fireEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Try Again" }));
    await pass(1000);
    expect(screen.getByText("You said Honda NSX")).toBeInTheDocument();
  });

  it("moves on to the next card", async () => {
    mockApi({ [SESSION_URL]: { body: SESSION }, [GUESS_URL]: { body: HIT } });
    await openPack();
    await click(/Toyota Supra/);
    await pass(3000);
    await click("Next");
    await pass(4000);
    await click(/Toyota Supra/);
    expect(getGuesses().map((guess) => guess.roundIndex)).toEqual([0, 1]);
  });

  it("keeps keyboard focus with the answers on the next card", async () => {
    mockApi({ [SESSION_URL]: { body: SESSION }, [GUESS_URL]: { body: HIT } });
    await openPack();
    await click(/Toyota Supra/);
    await pass(3000);
    await click("Next");
    await pass(4000);
    expect(screen.getByRole("group", { name: "Which car is this?" })).toHaveFocus();
  });

  it("shows the final score after the last card", async () => {
    mockApi({ [SESSION_URL]: { body: { ...SESSION, roundScores: [1190] } }, [GUESS_URL]: { body: FINAL_HIT } });
    await resumeSecondCard();
    await click(/Toyota Supra/);
    await pass(3000);
    await click("See your score");
    await pass(3000);
    expect(screen.getByText((2380).toLocaleString())).toBeInTheDocument();
  });

  it("resumes at the first unanswered card", async () => {
    mockApi({ [SESSION_URL]: { body: { ...SESSION, roundScores: [700] } } });
    await resumeSecondCard();
    expect(screen.getByRole("button", { name: "Photo on card 2 of 2. Look closer" })).toBeInTheDocument();
  });

  it("shows the saved result when the challenge is already finished", async () => {
    mockApi({
      [SESSION_URL]: { ok: false, body: { error: "Already played", existingSessionId: "s-9" } },
      "/api/daily-challenge/result": { body: { totalScore: 4321, rounds: [true, false], rank: 1, totalPlayers: 100, topPercent: 1 } },
    });
    render(<DailyChallengeScreen />);
    await pass(200);
    expect(screen.getByText((4321).toLocaleString())).toBeInTheDocument();
  });

  it("asks before leaving an unfinished challenge", async () => {
    mockApi({ [SESSION_URL]: { body: SESSION } });
    render(<DailyChallengeScreen />);
    await pass(100);
    await click("Home");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("goes home once leaving is confirmed", async () => {
    mockApi({ [SESSION_URL]: { body: SESSION } });
    render(<DailyChallengeScreen />);
    await pass(100);
    await click("Home");
    await click("Leave");
    expect(mockPush).toHaveBeenCalledWith("/");
  });
});
