"use client";
// Lets an admin page talk to the shell around it.
import { createContext, useContext } from "react";

/** Asks about unsaved edits, then runs the action unless the admin cancels. */
export type NavigationBlocker = (action: () => void) => void;

interface AdminContextValue {
  /** Sidebar links go through the blocker until it is set back to null. */
  setNavigationBlocker: (blocker: NavigationBlocker | null) => void;
  /** Call after finishing an item, so the sidebar count drops. */
  refreshTodoCounts: () => void;
}

export const AdminContext = createContext<AdminContextValue>({
  setNavigationBlocker: () => {},
  refreshTodoCounts: () => {},
});

export function useAdmin(): AdminContextValue {
  return useContext(AdminContext);
}
