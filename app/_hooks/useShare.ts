"use client";
// Shares a page with the device's own share sheet, or copies its link where there isn't one.
import { useState } from "react";

const COPIED_MS = 2000;

export function useShare() {
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function share(text: string, url: string) {
    setError(null);
    try {
      if (navigator.share) {
        await navigator.share({ title: "Autoguessr", text, url });
      } else {
        await navigator.clipboard.writeText(url);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), COPIED_MS);
      }
    } catch (err) {
      const isCancelled = err instanceof DOMException && err.name === "AbortError";
      if (!isCancelled) setError("Couldn't share. Copy the link from your address bar instead.");
    }
  }
  return { isCopied, error, share };
}
