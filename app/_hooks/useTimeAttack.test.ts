// @vitest-environment happy-dom
// Tests for the Time Attack game flow.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GameData } from "./useGameLoader";
import { useTimeAttack } from "./useTimeAttack";

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));
const router = { push: mockPush };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const GAME: GameData = {
  gameId: "game-1",
  timeLimitMs: 30_000,
  rounds: [1, 2, 3].map((n) => ({
    roundId: `r-${n}`, sequenceNumber: n, imageId: `i-${n}`, imageUrl: `https://img.test/${n}.jpg`,
  })),
};

function mockReplies(isCorrect: boolean, status = 200) {
  global.fetch = vi.fn(async (input) => {
    if (input === "/api/session/end") return Response.json({});
    return Response.json(
      { makeMatch: isCorrect, modelMatch: isCorrect, pointsEarned: isCorrect ? 1 : 0, vehicle: { make: "Saab", model: "900" } },
      { status },
    );
  });
}

function getRequests(path: string) {
  return vi.mocked(global.fetch).mock.calls.filter(([input]) => input === path);
}

function startGame() {
  return renderHook(() => useTimeAttack({ gameData: GAME, username: "", isStarted: true })).result;
}

async function wait(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

beforeEach(() => {
  vi.useFakeTimers();
  mockPush.mockClear();
  mockReplies(true);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useTimeAttack", () => {
  it("moves on without waiting for the answer to be checked", async () => {
    global.fetch = vi.fn(() => new Promise<Response>(() => {}));
    const result = startGame();
    await wait(1000);
    act(() => result.current.handleAnswer("v-1", "Saab 900"));
    expect(result.current.currentIndex).toBe(1);
  });

  it("scores a correct answer", async () => {
    const result = startGame();
    await wait(1000);
    act(() => result.current.handleAnswer("v-1", "Saab 900"));
    await wait(0);
    expect(result.current.score).toBe(1);
  });

  it("carries on after a wrong answer", async () => {
    mockReplies(false);
    const result = startGame();
    await wait(1000);
    act(() => result.current.handleAnswer("v-2", "Volvo 240"));
    await wait(0);
    expect(result.current.phase).toBe("playing");
  });

  it("ignores a double tap", async () => {
    const result = startGame();
    await wait(1000);
    act(() => result.current.handleAnswer("v-1", "Saab 900"));
    act(() => result.current.handleAnswer("v-1", "Saab 900"));
    expect(result.current.currentIndex).toBe(1);
  });

  it("uses one clock for the whole game", async () => {
    const result = startGame();
    await wait(20_000);
    act(() => result.current.handleAnswer("v-1", "Saab 900"));
    await wait(10_000);
    expect(mockPush).toHaveBeenCalledWith("/results?gameId=game-1&mode=time_attack");
  });

  it("ignores answers after time runs out", async () => {
    const result = startGame();
    await wait(30_000);
    act(() => result.current.handleAnswer("v-1", "Saab 900"));
    expect(getRequests("/api/guess")).toHaveLength(0);
  });

  it("ends early when every car has been answered", async () => {
    const result = startGame();
    for (const { roundId } of GAME.rounds) {
      await wait(1000);
      act(() => result.current.handleAnswer(roundId, "Saab 900"));
    }
    await wait(0);
    expect(mockPush).toHaveBeenCalledOnce();
  });

  describe("when answers can't be saved", () => {
    async function failToSave() {
      mockReplies(true, 500);
      const result = startGame();
      await wait(1000);
      act(() => result.current.handleAnswer("v-1", "Saab 900"));
      await wait(29_000);
      return result;
    }

    it("waits instead of saving a score that is too low", async () => {
      expect((await failToSave()).current.phase).toBe("failed");
    });

    it("sends them again on retry", async () => {
      const result = await failToSave();
      mockReplies(true);
      act(() => result.current.handleRetry());
      await wait(0);
      expect(result.current.score).toBe(1);
    });
  });
});
