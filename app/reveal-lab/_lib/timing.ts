// Timing and tile layout rules for the reveal effects.
import type { Region } from "@/app/lib/hardcore-reveal";

/** How far the reveal has got, from 0 to 1. In steps it holds still between changes. */
export function getProgress(seconds: number, stepSeconds: number, stepCount: number, isSmooth: boolean): number {
  const steps = seconds / stepSeconds;
  return Math.min((isSmooth ? steps : Math.floor(steps)) / stepCount, 1);
}

export function getOpenTileCount(seconds: number, start: number, everySeconds: number, total: number): number {
  return Math.min(start + Math.floor(seconds / everySeconds), total);
}

/** Splits the image into any number of tiles. When they don't divide evenly, some rows get wider tiles. */
export function layoutTiles(count: number): Region[] {
  const rows = Math.max(1, Math.round(Math.sqrt(count)));
  return Array.from({ length: rows }, (_, row) => {
    const tilesInRow = Math.floor(count / rows) + (row < count % rows ? 1 : 0);
    return Array.from({ length: tilesInRow }, (_, column) => ({
      x: column / tilesInRow,
      y: row / rows,
      width: 1 / tilesInRow,
      height: 1 / rows,
    }));
  }).flat();
}

/** A number from 0 to 1 that is always the same for the same input, so effects don't flicker between frames. */
export function getNoise(index: number, seed: number): number {
  let hash = Math.imul(index + 1, 374761393) ^ Math.imul(seed + 1, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

export function getShuffledOrder(count: number, seed: number): number[] {
  return Array.from({ length: count }, (_, i) => i).sort((a, b) => getNoise(a, seed) - getNoise(b, seed));
}
