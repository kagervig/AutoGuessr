"use client";
// Tells whether the page is running in the browser yet, for content the server can't know.
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

export function useIsHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
