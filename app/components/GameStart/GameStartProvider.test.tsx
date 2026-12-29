// @vitest-environment happy-dom
// Tests for the start screen that covers the page while a game loads.
import { act, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameStartProvider, useGameStart } from "./GameStartProvider";

let hook: { current: ReturnType<typeof useGameStart> };
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  hook = renderHook(useGameStart, { wrapper: GameStartProvider }).result;
});
afterEach(() => { vi.useRealTimers(); });

describe("GameStartProvider", () => {
  it("names the mode that is starting", async () => {
    act(() => { hook.current.begin({ mode: "easy" }); });
    expect(screen.getByRole("status")).toHaveTextContent("Rookie");
  });

  it("keeps the page until it is covered", async () => {
    const onCovered = vi.fn();
    act(() => { hook.current.begin({ mode: "easy" }).then(onCovered); });
    await pass(200);
    expect(onCovered).not.toHaveBeenCalled();
  });

  it("holds a fast game back until the start screen has been seen", async () => {
    const onReady = vi.fn();
    act(() => { hook.current.begin({ mode: "easy" }); });
    hook.current.finish().then(onReady);
    await pass(300);
    expect(onReady).not.toHaveBeenCalled();
  });

  it("lets the game through once it is ready", async () => {
    const onReady = vi.fn();
    act(() => { hook.current.begin({ mode: "easy" }); });
    hook.current.finish().then(onReady);
    await pass(3000);
    expect(onReady).toHaveBeenCalled();
  });

  it("doesn't delay a game that was opened directly", async () => {
    const onReady = vi.fn();
    hook.current.finish().then(onReady);
    await pass(0);
    expect(onReady).toHaveBeenCalled();
  });

  it("gets out of the way when a game takes too long", async () => {
    act(() => { hook.current.begin({ mode: "easy" }); });
    await pass(12_000);
    expect(hook.current.isCovering).toBe(false);
  });

  it("clears at once when cancelled", async () => {
    act(() => { hook.current.begin({ mode: "easy" }); });
    act(() => hook.current.cancel());
    await pass(1000);
    expect(hook.current.isCovering).toBe(false);
  });
});
