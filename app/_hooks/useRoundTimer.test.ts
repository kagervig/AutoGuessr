// @vitest-environment happy-dom
// Tests for useRoundTimer.
import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getRevealVariant } from "@/app/lib/hardcore-reveal";
import type { RevealVariant } from "@/app/lib/mode-config";
import { useRoundTimer } from "./useRoundTimer";
import type { GameData } from "./useGameLoader";

const GAME_DATA: GameData = {
  gameId: "game-1",
  rounds: [
    {
      roundId: "round-1",
      sequenceNumber: 1,
      imageId: "img-1",
      imageUrl: "https://example.com/car1.jpg",
    },
    {
      roundId: "round-2",
      sequenceNumber: 2,
      imageId: "img-2",
      imageUrl: "https://example.com/car2.jpg",
    },
  ],
  timeLimitMs: 10_000,
};

describe("useRoundTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("resets hasSubmittedRef to false when currentIndex changes", () => {
    const onTimeout = { current: vi.fn() };
    const { result, rerender } = renderHook(
      ({ currentIndex }) =>
        useRoundTimer({
          mode: "easy",
          gameData: GAME_DATA,
          currentIndex,
          introVisible: false,
          onTimeout,
        }),
      { initialProps: { currentIndex: 0 } },
    );

    result.current.hasSubmittedRef.current = true;
    rerender({ currentIndex: 1 });

    expect(result.current.hasSubmittedRef.current).toBe(false);
  });

  it("calls onTimeout after the game's time limit", async () => {
    const onTimeout = { current: vi.fn() };
    renderHook(() =>
      useRoundTimer({
        mode: "easy",
        gameData: GAME_DATA,
        currentIndex: 0,
        introVisible: false,
        onTimeout,
      }),
    );

    await act(async () => {
      vi.advanceTimersByTime(10_000);
    });

    expect(onTimeout.current).toHaveBeenCalled();
  });

  it("does not call onTimeout when introVisible is true", async () => {
    const onTimeout = { current: vi.fn() };
    renderHook(() =>
      useRoundTimer({
        mode: "easy",
        gameData: GAME_DATA,
        currentIndex: 0,
        introVisible: true,
        onTimeout,
      }),
    );

    await act(async () => {
      vi.advanceTimersByTime(10_000);
    });

    expect(onTimeout.current).not.toHaveBeenCalled();
  });

  describe("Hardcore reveal", () => {
    /** Finds a game whose first round uses the given variant. */
    function getGameId(variant: RevealVariant): string {
      const gameIds = Array.from({ length: 50 }, (_, i) => `game-${i}`);
      return gameIds.find((id) => getRevealVariant(id, 1) === variant)!;
    }

    function renderHardcore(variant: RevealVariant = "pixels") {
      const props = { mode: "hardcore", gameData: { ...GAME_DATA, gameId: getGameId(variant), timeLimitMs: 45_000 }, introVisible: false, onTimeout: { current: vi.fn() } };
      return renderHook(({ currentIndex }) => useRoundTimer({ ...props, currentIndex }), { initialProps: { currentIndex: 0 } });
    }

    it.each([
      ["tiles", 0, 1],
      ["tiles", 4_000, 2],
      ["tiles", 44_000, 12],
      ["pixels", 2_000, 2],
      ["pixels", 30_000, 11],
      ["scrambled", 20_000, 11],
    ] as const)("%s after %i ms is at step %i", (variant, elapsedMs, step) => {
      const { result } = renderHardcore(variant);
      act(() => { vi.advanceTimersByTime(elapsedMs); });
      expect(result.current.revealStep).toBe(step);
    });

    it("starts over for the next car", () => {
      const { result, rerender } = renderHardcore();
      act(() => { vi.advanceTimersByTime(12_000); });
      rerender({ currentIndex: 1 });
      expect(result.current.revealStep).toBe(1);
    });
  });

  it("populates currentRoundIdRef and currentRoundImageUrlRef for the active round", () => {
    const onTimeout = { current: vi.fn() };
    const { result } = renderHook(() =>
      useRoundTimer({
        mode: "easy",
        gameData: GAME_DATA,
        currentIndex: 1,
        introVisible: false,
        onTimeout,
      }),
    );

    expect(result.current.currentRoundIdRef.current).toBe("round-2");
    expect(result.current.currentRoundImageUrlRef.current).toBe(
      "https://example.com/car2.jpg",
    );
  });

  it("never times out in Garage", () => {
    const onTimeout = { current: vi.fn() };
    const gameData = { ...GAME_DATA, timeLimitMs: undefined };
    renderHook(() => useRoundTimer({ mode: "practice", gameData, currentIndex: 0, introVisible: false, onTimeout }));
    act(() => { vi.advanceTimersByTime(60 * 60 * 1000); });
    expect(onTimeout.current).not.toHaveBeenCalled();
  });
});
