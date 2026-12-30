"use client";
// Sends image ratings and reports for the image being shown, undoing the change if a request fails.
import { useState } from "react";

type Rating = "up" | "down";

interface Feedback {
  imageId: string | null;
  rating: Rating | null;
  isReported: boolean;
}

async function sendFeedback(url: string, init: RequestInit): Promise<boolean> {
  try {
    const res = await fetch(url, init);
    if (res.ok) return true;
  } catch {
    // Reported below along with server errors.
  }
  console.error("[useImageFeedback] Request failed:", url);
  return false;
}

export function useImageFeedback(imageId: string | null) {
  const [saved, setSaved] = useState<Feedback>({ imageId: null, rating: null, isReported: false });
  const feedback = saved.imageId === imageId ? saved : { imageId, rating: null, isReported: false };

  // Ignored when the player has already moved on to another image.
  function undo(change: Partial<Feedback>) {
    setSaved((current) => (current.imageId === imageId ? { ...current, ...change } : current));
  }

  async function handleRateImage(value: Rating) {
    if (!imageId) return;
    const next = feedback.rating === value ? null : value;
    setSaved({ ...feedback, rating: next });
    if (next === null) return;
    const isSent = await sendFeedback(`/api/image/${imageId}/rate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: next === "up" ? 1 : -1 }),
    });
    if (!isSent) undo({ rating: feedback.rating });
  }

  async function handleReportImage() {
    if (!imageId || feedback.isReported) return;
    setSaved({ ...feedback, isReported: true });
    const isSent = await sendFeedback(`/api/image/${imageId}/report`, { method: "POST" });
    if (!isSent) undo({ isReported: false });
  }

  return {
    imageRating: feedback.rating,
    imageReported: feedback.isReported,
    handleRateImage,
    handleReportImage,
  };
}
