"use client";
// Loads how many cards the player has and where they are with the daily.
import { useEffect, useState } from "react";
import type { DeckStatus } from "@/app/lib/player-cards";

let request: Promise<DeckStatus | null> | null = null;

/** The menu and the page ask at the same moment, so they share one request. */
function loadDeckStatus(): Promise<DeckStatus | null> {
  request ??= fetch("/api/deck/status")
    .then((res) => (res.ok ? (res.json() as Promise<DeckStatus>) : null))
    .catch(() => null)
    .finally(() => { request = null; });
  return request;
}

/** Null until it has loaded, and if it can't be. */
export function useDeckStatus(): DeckStatus | null {
  const [status, setStatus] = useState<DeckStatus | null>(null);
  useEffect(() => {
    let isCancelled = false;
    loadDeckStatus().then((loaded) => { if (!isCancelled) setStatus(loaded); });
    return () => { isCancelled = true; };
  }, []);
  return status;
}
