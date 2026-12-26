// Tests for the Hardcore reveal rules.
import { describe, expect, it, vi } from "vitest";
import { drawCover, getRevealMultiplier, getRevealTiming, getRevealVariant, rankRegions } from "./hardcore-reveal";
import { MODE_CONFIG } from "./mode-config";
import { layoutTiles } from "./reveal-timing";

const TILE_SIZE = 4;
const columns = 4;
const rows = 3;
const CENTRE_TILES = [5, 6];
const CORNER_TILES = [0, 3, 8, 11];

/** Draws each tile as a checkerboard of its two grey levels. */
function drawTiles(getLevels: (tile: number) => [number, number]): Uint8ClampedArray {
  const width = columns * TILE_SIZE;
  const pixels = new Uint8ClampedArray(width * rows * TILE_SIZE * 4);
  for (let i = 0; i < pixels.length / 4; i++) {
    const x = i % width;
    const y = Math.floor(i / width);
    const tile = Math.floor(y / TILE_SIZE) * columns + Math.floor(x / TILE_SIZE);
    pixels.fill(getLevels(tile)[(x + y) % 2], i * 4, i * 4 + 3);
  }
  return pixels;
}

function rankTiles(pixels: Uint8ClampedArray | null, tileSize: number): number[] {
  return rankRegions(pixels, columns * tileSize, rows * tileSize, layoutTiles(columns * rows));
}

describe("getRevealMultiplier", () => {
  it.each([
    ["tiles", 1, 4],
    ["tiles", 12, 1],
    ["pixels", 1, 4],
    ["pixels", 6, 2.5],
    ["pixels", 11, 1],
    ["scrambled", 11, 1],
    ["scrambled", 0, 4],
    ["scrambled", 99, 1],
  ] as const)("for %s at step %i is ×%d", (variant, step, expected) => {
    expect(getRevealMultiplier(step, variant)).toBeCloseTo(expected);
  });
});

describe("getRevealTiming", () => {
  it.each(["tiles", "pixels", "scrambled"] as const)("clears %s before the round ends", (variant) => {
    const { stepSeconds, stepCount } = getRevealTiming(variant);
    expect(stepSeconds * (stepCount - 1) * 1000).toBeLessThan(MODE_CONFIG.hardcore.timeLimitMs);
  });
});

describe("getRevealVariant", () => {
  function getVariants(gameId: string) {
    return [1, 2, 3, 4, 5, 6].map((round) => getRevealVariant(gameId, round));
  }

  it.each([0, 3])("uses all three in the three rounds after round %i", (start) => {
    expect(getVariants("game-1").slice(start, start + 3).sort()).toEqual(["pixels", "scrambled", "tiles"]);
  });

  it("gives the same answer every time", () => {
    expect(getVariants("game-1")).toEqual(getVariants("game-1"));
  });

  it("changes the order between games", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, i) => getVariants(`game-${i}`).join()));
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe("drawCover", () => {
  function draw(naturalWidth: number, naturalHeight: number) {
    const drawImage = vi.fn();
    const context = { canvas: { width: 160, height: 90 }, drawImage } as unknown as CanvasRenderingContext2D;
    drawCover(context, { naturalWidth, naturalHeight } as HTMLImageElement);
    return drawImage.mock.calls[0].slice(1);
  }

  it("lets the top and bottom of a tall image overflow", () => {
    expect(draw(320, 240)).toEqual([0, -15, 160, 120]);
  });

  it("lets the sides of a wide image overflow", () => {
    expect(draw(360, 90)).toEqual([-100, 0, 360, 90]);
  });

  it("draws the same area when the browser reports a smaller size than the file", () => {
    expect(draw(80, 60)).toEqual(draw(320, 240));
  });
});

describe("rankRegions", () => {
  it("starts at the centre when every tile has the same detail", () => {
    expect(rankTiles(drawTiles(() => [60, 180]), TILE_SIZE).slice(0, 2).sort()).toEqual(CENTRE_TILES);
  });

  it("starts at the centre when the pixels can't be read", () => {
    expect(rankTiles(null, TILE_SIZE).slice(0, 2).sort()).toEqual(CENTRE_TILES);
  });

  it("leaves plain centre tiles until last", () => {
    const pixels = drawTiles((tile) => (CENTRE_TILES.includes(tile) ? [120, 124] : [60, 180]));
    expect(rankTiles(pixels, TILE_SIZE).slice(-2).sort()).toEqual(CENTRE_TILES);
  });

  it("leaves mostly black tiles until last", () => {
    const pixels = drawTiles((tile) => (tile === 5 ? [0, 40] : [60, 180]));
    expect(rankTiles(pixels, TILE_SIZE).at(-1)).toBe(5);
  });

  it("prefers a detailed corner to a dull centre", () => {
    const pixels = drawTiles((tile) => (CORNER_TILES.includes(tile) ? [40, 220] : [110, 140]));
    expect(CORNER_TILES).toContain(rankTiles(pixels, TILE_SIZE)[0]);
  });

  it("includes every tile once", () => {
    expect(new Set(rankTiles(drawTiles(() => [60, 180]), TILE_SIZE)).size).toBe(columns * rows);
  });
});
