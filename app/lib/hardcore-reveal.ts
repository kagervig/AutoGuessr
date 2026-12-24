// Works out what Hardcore shows at each step and how much it is worth.
import { HARDCORE_REVEAL, TILE_REVEAL } from "./mode-config";

const MAX_DETAIL = 60;
const CHANNELS = 4;

export function getRevealMultiplier(step: number): number {
  const { stepCount, maxMultiplier, minMultiplier } = HARDCORE_REVEAL;
  const clamped = Math.max(1, Math.min(stepCount, step));
  return minMultiplier + ((maxMultiplier - minMultiplier) * (stepCount - clamped)) / (stepCount - 1);
}

/** The part of an image that stays visible when it is cropped to fill a box, like CSS `object-fit: cover`. */
export function getCoverCrop(width: number, height: number, boxRatio: number) {
  const cropWidth = Math.min(width, height * boxRatio);
  const cropHeight = Math.min(height, width / boxRatio);
  return { x: (width - cropWidth) / 2, y: (height - cropHeight) / 2, width: cropWidth, height: cropHeight };
}

/** Distance from the centre of the grid: 0 in the middle, 1 at a corner tile. */
function getCentreDistance(tile: number): number {
  const { columns, rows } = TILE_REVEAL;
  const midColumn = (columns - 1) / 2;
  const midRow = (rows - 1) / 2;
  const x = ((tile % columns) - midColumn) / midColumn;
  const y = (Math.floor(tile / columns) - midRow) / midRow;
  return Math.hypot(x, y) / Math.SQRT2;
}

function measureTile(pixels: Uint8ClampedArray, tile: number, tileSize: number) {
  const { columns } = TILE_REVEAL;
  const left = (tile % columns) * tileSize;
  const top = Math.floor(tile / columns) * tileSize;
  const values: number[] = [];
  for (let y = top; y < top + tileSize; y++) {
    for (let x = left; x < left + tileSize; x++) {
      const i = (y * columns * tileSize + x) * CHANNELS;
      values.push(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
    }
  }
  const brightness = values.reduce((sum, v) => sum + v, 0) / values.length;
  const detail = Math.sqrt(values.reduce((sum, v) => sum + (v - brightness) ** 2, 0) / values.length);
  return { brightness, detail };
}

/**
 * Orders tiles so the ones most likely to show the car open first.
 *
 * @param pixels - RGBA pixels of the image shrunk to `tileSize` pixels per tile, or null if they can't be read.
 */
export function rankTiles(pixels: Uint8ClampedArray | null, tileSize: number): number[] {
  const { columns, rows, minDetail, minBrightness, centreBias } = TILE_REVEAL;
  const tiles = Array.from({ length: columns * rows }, (_, tile) => {
    const centreWeight = 1 - centreBias * getCentreDistance(tile);
    if (!pixels) return { tile, isPlain: false, score: centreWeight };
    const { brightness, detail } = measureTile(pixels, tile, tileSize);
    return {
      tile,
      isPlain: detail < minDetail || brightness < minBrightness,
      score: Math.min(detail / MAX_DETAIL, 1) * centreWeight,
    };
  });
  return tiles
    .sort((a, b) => Number(a.isPlain) - Number(b.isPlain) || b.score - a.score)
    .map(({ tile }) => tile);
}
