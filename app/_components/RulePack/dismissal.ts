// Remembers whether a player has hidden a mode's Rule Pack, so it stops opening on its own.

// Kept from the old scoring intro so players who already hid it stay hidden.
// NOTE: change this key (e.g. add a version suffix) whenever MODE_RULES changes, so the popup opens once more for everyone.
const STORAGE_KEY_PREFIX = "ag_scoring_intro_dismissed_";

function key(mode: string): string {
  return `${STORAGE_KEY_PREFIX}${mode}`;
}

/** Whether to open the Rule Pack by itself before a game. Private windows can throw, so when unsure, show it. */
export function shouldAutoOpenRules(mode: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return !localStorage.getItem(key(mode));
  } catch {
    return true;
  }
}

export function isRulesHidden(mode: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(localStorage.getItem(key(mode)));
  } catch {
    return false;
  }
}

export function setRulesHidden(mode: string, hidden: boolean): void {
  try {
    if (hidden) localStorage.setItem(key(mode), "1");
    else localStorage.removeItem(key(mode));
  } catch {
    // Private windows can throw; there is nothing to persist then.
  }
}
