// @vitest-environment happy-dom
// Tests for useImageFeedback.
import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useImageFeedback } from "./useImageFeedback";

function mockFetch(ok: boolean) {
  global.fetch = vi.fn().mockResolvedValue({ ok } as Response);
}

describe("useImageFeedback", () => {
  beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("sends a thumbs down to the image's rate endpoint", async () => {
    mockFetch(true);
    const { result } = renderHook(() => useImageFeedback("img-1"));
    await act(() => result.current.handleRateImage("down"));
    expect(global.fetch).toHaveBeenCalledWith("/api/image/img-1/rate", expect.objectContaining({ body: JSON.stringify({ value: -1 }) }));
  });

  it("sends a report to the image's report endpoint", async () => {
    mockFetch(true);
    const { result } = renderHook(() => useImageFeedback("img-1"));
    await act(() => result.current.handleReportImage());
    expect(global.fetch).toHaveBeenCalledWith("/api/image/img-1/report", expect.objectContaining({ method: "POST" }));
  });

  it("undoes the rating when the server refuses it", async () => {
    mockFetch(false);
    const { result } = renderHook(() => useImageFeedback("img-1"));
    await act(() => result.current.handleRateImage("up"));
    expect(result.current.imageRating).toBeNull();
  });

  it("undoes the report when the request fails", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useImageFeedback("img-1"));
    await act(() => result.current.handleReportImage());
    expect(result.current.imageReported).toBe(false);
  });

  it("logs a failed request", async () => {
    mockFetch(false);
    const { result } = renderHook(() => useImageFeedback("img-1"));
    await act(() => result.current.handleRateImage("up"));
    expect(console.error).toHaveBeenCalledWith("[useImageFeedback] Request failed:", "/api/image/img-1/rate");
  });

  it("starts clean for the next image", async () => {
    mockFetch(true);
    const { result, rerender } = renderHook(({ id }) => useImageFeedback(id), { initialProps: { id: "img-1" } });
    await act(() => result.current.handleRateImage("up"));
    rerender({ id: "img-2" });
    expect(result.current.imageRating).toBeNull();
  });
});
