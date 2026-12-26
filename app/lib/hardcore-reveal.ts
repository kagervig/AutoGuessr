// Works out what Hardcore shows at each step and how much it is worth.
import { HARDCORE_REVEAL, HARDCORE_VARIANTS, TILE_RANKING, type RevealVariant } from "./mode-config";
import { createSeededRandom } from "./seeded-random";

const MAX_DETAIL = 60;
const CHANNELS = 4;

/** How often the image changes, and how many looks it has from fully hidden to fully clear. */
export function getRevealTiming(variant: RevealVariant): { stepSeconds: number; stepCount: number } {
  if (variant === "tiles") {
    const { start, every, total } = HARDCORE_VARIANTS.tiles;
    return { stepSeconds: every, stepCount: total - start + 1 };
  }
  const { stepSeconds, stepCount } = HARDCORE_VARIANTS[variant];
  return { stepSeconds, stepCount: stepCount + 1 };
}

/**
 * Picks how a round hides its image. Every run of rounds uses each variant once, in a random order.
 *
 * It depends only on the game and round, so the browser and server agree without sending it.
 */
export function getRevealVariant(gameId: string, sequenceNumber: number): RevealVariant {
  const variants = Object.keys(HARDCORE_VARIANTS) as RevealVariant[];
  const index = sequenceNumber - 1;
  const random = createSeededRandom(`${gameId}:${Math.floor(index / variants.length)}`);
  const order = variants
    .map((variant) => ({ variant, position: random() }))
    .sort((a, b) => a.position - b.position);
  return order[index % variants.length].variant;
}

export function getRevealMultiplier(step: number, variant: RevealVariant): number {
  const { maxMultiplier, minMultiplier } = HARDCORE_REVEAL;
  const { stepCount } = getRevealTiming(variant);
  const clamped = Math.max(1, Math.min(stepCount, step));
  return minMultiplier + ((maxMultiplier - minMultiplier) * (stepCount - clamped)) / (stepCount - 1);
}

/**
 * Draws an image to fill the canvas, like CSS `object-fit: cover`.
 *
 * It always draws the whole image and lets the edges overflow. Picking out a source area doesn't work, because
 * the size a responsive image reports can be much smaller than its file.
 */
export function drawCover(context: CanvasRenderingContext2D, image: HTMLImageElement) {
  const { width, height } = context.canvas;
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawnWidth = image.naturalWidth * scale;
  const drawnHeight = image.naturalHeight * scale;
  context.drawImage(image, (width - drawnWidth) / 2, (height - drawnHeight) / 2, drawnWidth, drawnHeight);
}

/** A tile's place in the image, as fractions of its width and height. */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Distance from the centre of the image: 0 in the middle, 1 for a tile in the corner. */
function getCentreDistance({ x, y, width, height }: Region): number {
  const toOffset = (start: number, size: number) => (size < 1 ? (start + size / 2 - 0.5) / (0.5 - size / 2) : 0);
  return Math.hypot(toOffset(x, width), toOffset(y, height)) / Math.SQRT2;
}

function measureRegion(pixels: Uint8ClampedArray, imageWidth: number, imageHeight: number, region: Region) {
  const values: number[] = [];
  for (let y = Math.round(region.y * imageHeight); y < Math.round((region.y + region.height) * imageHeight); y++) {
    for (let x = Math.round(region.x * imageWidth); x < Math.round((region.x + region.width) * imageWidth); x++) {
      const i = (y * imageWidth + x) * CHANNELS;
      values.push(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
    }
  }
  const brightness = values.reduce((sum, v) => sum + v, 0) / values.length;
  const detail = Math.sqrt(values.reduce((sum, v) => sum + (v - brightness) ** 2, 0) / values.length);
  return { brightness, detail };
}

/** Orders regions so the ones most likely to show the car come first. Without pixels, the centre comes first. */
export function rankRegions(
  pixels: Uint8ClampedArray | null,
  imageWidth: number,
  imageHeight: number,
  regions: Region[],
): number[] {
  const { minDetail, minBrightness, centreBias } = TILE_RANKING;
  const tiles = regions.map((region, tile) => {
    const centreWeight = 1 - centreBias * getCentreDistance(region);
    if (!pixels) return { tile, isPlain: false, score: centreWeight };
    const { brightness, detail } = measureRegion(pixels, imageWidth, imageHeight, region);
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
