"use client";
// Holds back an action that would lose unsaved edits until the admin decides what to do with them.
import { useEffect, useState } from "react";
import { useAdmin } from "./AdminContext";

/** `savedItems` are the records just saved, if any, since state read by the action predates the save. */
export type GuardedAction<T> = (savedItems: T[]) => void;

export function useUnsavedGuard<T>() {
  const [isDirty, setIsDirty] = useState(false);
  const { setNavigationBlocker } = useAdmin();
  const [pendingAction, setPendingAction] = useState<GuardedAction<T> | null>(null);

  useEffect(() => {
    if (!isDirty) return;
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (!isDirty) return;
    setNavigationBlocker((action) => setPendingAction(() => action));
    return () => setNavigationBlocker(null);
  }, [isDirty, setNavigationBlocker]);

  function guard(action: GuardedAction<T>) {
    if (isDirty) setPendingAction(() => action);
    else action([]);
  }

  function proceed(savedItems: T[] = []) {
    setIsDirty(false);
    setPendingAction(null);
    pendingAction?.(savedItems);
  }

  function cancel() {
    setPendingAction(null);
  }

  return { isDirty, setIsDirty, isAsking: pendingAction !== null, guard, proceed, cancel };
}
