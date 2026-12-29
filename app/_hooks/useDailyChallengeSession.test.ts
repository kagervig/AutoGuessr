// @vitest-environment happy-dom
// Tests for useDailyChallengeSession.
import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useDailyChallengeSession } from "./useDailyChallengeSession";
import type { DailyChallengeData } from "./useDailyChallengeLoader";

const DISTRACTOR_A = { vehicleId: "v-1", label: "Toyota Supra" };
const DISTRACTOR_B = { vehicleId: "v-2", label: "Nissan GT-R" };
const DISTRACTOR_C = { vehicleId: "v-3", label: "Honda NSX" };
const DISTRACTOR_D = { vehicleId: "v-4", label: "Mazda RX-7" };

const DATA: DailyChallengeData = {
  sessionId: "s-1",
  date: "2025-01-01",
  roundScores: [],
  rounds: Array.from({ length: 10 }, (_, i) => ({
    roundIndex: i,
    imageId: `img-${i}`,
    imageUrl: `https://img.test/car-${i}.jpg`,
    distractors: [DISTRACTOR_A, DISTRACTOR_B, DISTRACTOR_C, DISTRACTOR_D],
    bonusFlags: { isHardcore: false, isCotd: false, isRareFind: false },
  })),
};

const VEHICLE = { make: "Toyota", model: "Supra", year: 1993, countryOfOrigin: "Japan", rarity: "rare" };

const GUESS_RESPONSE = {
  correct: true,
  correctVehicleId: "v-1",
  vehicle: VEHICLE,
  score: 1190,
  bonusesEarned: [],
  isFinal: false,
};

function mockFetch(response: unknown, ok = true) {
  global.fetch = vi.fn().mockResolvedValue({
    ok,
    json: () => Promise.resolve(response),
  } as Response);
}

function makeHook(data: DailyChallengeData | null = DATA, isPhotoVisible = true) {
  let index = 0;
  const setIndex = vi.fn((updater: number | ((i: number) => number)) => {
    index = typeof updater === "function" ? updater(index) : updater;
  });
  return renderHook(
    (props) => useDailyChallengeSession({ data, currentIndex: index, setCurrentIndex: setIndex, ...props }),
    { initialProps: { isPhotoVisible } },
  );
}

describe("useDailyChallengeSession", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("starts in answering state with score 0", () => {
    const { result } = makeHook();
    expect(result.current.roundState).toBe("answering");
    expect(result.current.score).toBe(0);
    expect(result.current.reveal).toBeNull();
    expect(result.current.selectedChoiceId).toBeNull();
  });

  it("exposes the current round from data", () => {
    const { result } = makeHook();
    expect(result.current.round).toEqual(DATA.rounds[0]);
  });

  it("returns null round when data is null", () => {
    const { result } = makeHook(null);
    expect(result.current.round).toBeNull();
  });

  it("transitions to revealed after a correct answer", async () => {
    mockFetch(GUESS_RESPONSE);
    const { result } = makeHook();
    await act(() => result.current.handleAnswer("v-1"));
    expect(result.current.roundState).toBe("revealed");
    expect(result.current.reveal?.correct).toBe(true);
    expect(result.current.reveal?.correctLabel).toBe("Toyota Supra");
    expect(result.current.reveal?.score).toBe(1190);
  });

  it("transitions to revealed after an incorrect answer", async () => {
    mockFetch({ ...GUESS_RESPONSE, correct: false, correctVehicleId: "v-1", score: 0 });
    const { result } = makeHook();
    await act(() => result.current.handleAnswer("v-2"));
    expect(result.current.reveal?.correct).toBe(false);
    expect(result.current.reveal?.guessedLabel).toBe("Nissan GT-R");
    expect(result.current.reveal?.correctLabel).toBe("Toyota Supra");
  });

  it("accumulates score across rounds", async () => {
    mockFetch(GUESS_RESPONSE);
    const { result } = makeHook();
    await act(() => result.current.handleAnswer("v-1"));
    expect(result.current.score).toBe(1190);
  });

  it("sets selectedChoiceId on answer", async () => {
    mockFetch(GUESS_RESPONSE);
    const { result } = makeHook();
    await act(() => result.current.handleAnswer("v-2"));
    expect(result.current.selectedChoiceId).toBe("v-2");
  });

  it("ignores duplicate handleAnswer calls", async () => {
    mockFetch(GUESS_RESPONSE);
    const { result } = makeHook();
    await act(async () => {
      result.current.handleAnswer("v-1");
      result.current.handleAnswer("v-2");
    });
    expect(vi.mocked(global.fetch)).toHaveBeenCalledTimes(1);
  });

  it("starts from the saved score when a session is resumed", () => {
    const { result } = makeHook({ ...DATA, roundScores: [1000, 0, 500] });
    expect(result.current.score).toBe(1500);
  });

  it("sends an explicit give-up", async () => {
    mockFetch({ ...GUESS_RESPONSE, correct: false, score: 0 });
    const { result } = makeHook();
    await act(() => result.current.handleGiveUp());
    const body = JSON.parse((vi.mocked(global.fetch).mock.calls[0][1] as RequestInit).body as string);
    expect(body).toMatchObject({ gaveUp: true, roundIndex: 0 });
  });

  it("reveals the correct car after giving up", async () => {
    mockFetch({ ...GUESS_RESPONSE, correct: false, score: 0 });
    const { result } = makeHook();
    await act(() => result.current.handleGiveUp());
    expect(result.current.reveal?.correctLabel).toBe("Toyota Supra");
  });

  describe.each([
    ["the network fails", () => { global.fetch = vi.fn().mockRejectedValue(new Error("Network failure")); }],
    ["the server returns an error", () => mockFetch({ error: "Broken" }, false)],
  ])("when %s", (_name, failRequest) => {
    it("flags the failed submission", async () => {
      failRequest();
      const { result } = makeHook();
      await act(() => result.current.handleAnswer("v-1"));
      expect(result.current.hasSubmitError).toBe(true);
    });

    it("stays on the round with the answer kept", async () => {
      failRequest();
      const { result } = makeHook();
      await act(() => result.current.handleAnswer("v-1"));
      expect(result.current).toMatchObject({ roundState: "answering", selectedChoiceId: "v-1", isSubmitting: false });
    });

    it("reveals the round when the retry succeeds", async () => {
      failRequest();
      const { result } = makeHook();
      await act(() => result.current.handleAnswer("v-1"));
      mockFetch(GUESS_RESPONSE);
      await act(() => result.current.handleRetry());
      expect(result.current).toMatchObject({ roundState: "revealed", score: 1190, hasSubmitError: false });
    });
  });

  it("includes bonusesEarned in reveal", async () => {
    mockFetch({
      ...GUESS_RESPONSE,
      bonusesEarned: [{ type: "hardcore", points: 1000 }],
    });
    const { result } = makeHook();
    await act(() => result.current.handleAnswer("v-1"));
    expect(result.current.reveal?.bonusesEarned).toEqual([{ type: "hardcore", points: 1000 }]);
  });

  it("reveals the details of the correct car", async () => {
    mockFetch(GUESS_RESPONSE);
    const { result } = makeHook();
    await act(() => result.current.handleAnswer("v-1"));
    expect(result.current.reveal?.vehicle).toEqual(VEHICLE);
  });

  it("handleNext advances to next round", async () => {
    mockFetch(GUESS_RESPONSE);
    const { result } = makeHook();
    await act(() => result.current.handleAnswer("v-1"));
    act(() => result.current.handleNext());
    await waitFor(() => expect(result.current.roundState).toBe("answering"));
    expect(result.current.reveal).toBeNull();
    expect(result.current.selectedChoiceId).toBeNull();
  });

  it("handleNext on final round transitions to complete", async () => {
    mockFetch({
      ...GUESS_RESPONSE,
      isFinal: true,
      totalScore: 10000,
      rank: 1,
      totalPlayers: 100,
      topPercent: 1,
    });
    const { result } = makeHook();
    await act(() => result.current.handleAnswer("v-1"));
    expect(result.current.reveal?.isFinal).toBe(true);
    expect(result.current.reveal?.totalScore).toBe(10000);
    expect(result.current.reveal?.rank).toBe(1);
    act(() => result.current.handleNext());
    expect(result.current.roundState).toBe("complete");
  });

  it("submits sessionId and roundIndex to guess endpoint", async () => {
    mockFetch(GUESS_RESPONSE);
    const { result } = makeHook();
    await act(() => result.current.handleAnswer("v-1"));
    const body = JSON.parse((vi.mocked(global.fetch).mock.calls[0][1] as RequestInit).body as string);
    expect(body.sessionId).toBe("s-1");
    expect(body.roundIndex).toBe(0);
    expect(body.vehicleId).toBe("v-1");
  });

  describe("while the photo is still hidden", () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it("does not run the clock", async () => {
      mockFetch(GUESS_RESPONSE);
      makeHook(DATA, false);
      await act(() => vi.advanceTimersByTimeAsync(60_000));
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("ignores answers", async () => {
      mockFetch(GUESS_RESPONSE);
      const { result } = makeHook(DATA, false);
      await act(() => result.current.handleAnswer("v-1"));
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("measures the answer time from when the photo appears", async () => {
      mockFetch(GUESS_RESPONSE);
      const { result, rerender } = makeHook(DATA, false);
      await act(() => vi.advanceTimersByTimeAsync(5_000));
      rerender({ isPhotoVisible: true });
      await act(() => vi.advanceTimersByTimeAsync(2_000));
      await act(() => result.current.handleAnswer("v-1"));
      const body = JSON.parse(vi.mocked(global.fetch).mock.calls[0][1]!.body as string);
      expect(body.timeTakenMs).toBe(2_000);
    });
  });

  describe("when the 30 seconds run out", () => {
    const TIMED_OUT_RESPONSE = { ...GUESS_RESPONSE, correct: false, score: 0 };

    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it("ends the round without an answer", async () => {
      mockFetch(TIMED_OUT_RESPONSE);
      makeHook();
      await act(() => vi.advanceTimersByTimeAsync(30_000));
      const body = JSON.parse(vi.mocked(global.fetch).mock.calls[0][1]!.body as string);
      expect(body).toMatchObject({ sessionId: "s-1", roundIndex: 0, gaveUp: true });
    });

    it("shows the correct answer", async () => {
      mockFetch(TIMED_OUT_RESPONSE);
      const { result } = makeHook();
      await act(() => vi.advanceTimersByTimeAsync(30_000));
      expect(result.current.reveal?.correctLabel).toBe("Toyota Supra");
    });

    it("leaves the round open until then", async () => {
      mockFetch(TIMED_OUT_RESPONSE);
      makeHook();
      await act(() => vi.advanceTimersByTimeAsync(29_000));
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("does nothing when the round was already answered", async () => {
      mockFetch(GUESS_RESPONSE);
      const { result } = makeHook();
      await act(() => result.current.handleAnswer("v-1"));
      await act(() => vi.advanceTimersByTimeAsync(30_000));
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
  });
});
