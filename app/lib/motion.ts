// Shared motion helpers used wherever an animation must bend to the player's Reduce Motion setting.

/** Calm motion is shorter, with no bounce or spin. It still plays: nothing is skipped. */
export function prefersCalmMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
