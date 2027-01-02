// The colours and artwork that go with each game mode, on the homepage and while a game starts.
import type { CSSProperties } from "react";
import { GameMode } from "./constants";

interface ModeTheme {
  color: string;
  light: string;
  deep: string;
  /** Text on top of `color`. */
  ink: string;
  /** Which part of the artwork shows in a wide, short strip: 0 is the top, 100 the bottom. */
  artPosition: number;
}

const MODE_THEMES: Record<GameMode, ModeTheme> = {
  [GameMode.Daily]: { color: "#e5163a", light: "#ff8a5c", deep: "#8d0620", ink: "#ffffff", artPosition: 52 },
  [GameMode.Easy]: { color: "#2fd05a", light: "#c8ff4a", deep: "#0a5a2a", ink: "#04210d", artPosition: 84 },
  [GameMode.Standard]: { color: "#2b62ff", light: "#5fe0ff", deep: "#0b1f7a", ink: "#ffffff", artPosition: 42 },
  [GameMode.Hardcore]: { color: "#8b3dff", light: "#ff5af1", deep: "#1c0647", ink: "#ffffff", artPosition: 72 },
  [GameMode.TimeAttack]: { color: "#ffc400", light: "#fff27a", deep: "#7a4a00", ink: "#1c1200", artPosition: 55 },
  [GameMode.HigherLower]: { color: "#00d0c0", light: "#c8ff4a", deep: "#004a50", ink: "#00282b", artPosition: 62 },
};

export function getModeStyle(mode: GameMode): CSSProperties {
  const { color, light, deep, ink, artPosition } = MODE_THEMES[mode];
  return {
    "--mode-color": color,
    "--mode-light": light,
    "--mode-deep": deep,
    "--mode-ink": ink,
    "--mode-art-position": `${artPosition}%`,
  } as CSSProperties;
}

export function getModeArt(mode: GameMode): string {
  return `/home/modes/${mode}.webp`;
}
