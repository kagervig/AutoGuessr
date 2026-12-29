// @vitest-environment happy-dom
// Tests for data that several parts of a page share.
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { reloadSharedData, useSharedData } from "./useSharedData";

let count = 0;
beforeEach(() => {
  count = 0;
  global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(++count) } as Response));
});

it("sends one request for everything on the page", async () => {
  const { result } = renderHook(() => [useSharedData("/a"), useSharedData("/a")]);
  await waitFor(() => expect(result.current).toEqual([1, 1]));
});

it("loads again when the data has changed", async () => {
  const { result } = renderHook(() => useSharedData("/b"));
  await waitFor(() => expect(result.current).toBe(1));
  act(() => reloadSharedData("/b"));
  await waitFor(() => expect(result.current).toBe(2));
});

it("is null when it can't be loaded", async () => {
  global.fetch = vi.fn().mockRejectedValue(new Error("offline"));
  const { result } = renderHook(() => useSharedData("/c"));
  await act(async () => {});
  expect(result.current).toBeNull();
});
