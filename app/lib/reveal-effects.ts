// Draws a hidden photo onto a canvas. Shared by Hardcore and the reveal lab, so both look the same.
import { drawCover, rankRegions, type Region } from "./hardcore-reveal";
import { getOpenTileCount, getProgress, getShuffledOrder, layoutTiles } from "./reveal-timing";

export const CHANNELS = 4;
const SAMPLE_WIDTH = 96;
const SAMPLE_HEIGHT = 54;
const COVERED_BLUR_WIDTH = 14;
const PHOTO_RATIO = 16 / 9;

export type Settings = Record<string, number | string>;

export interface Frame {
  context: CanvasRenderingContext2D;
  /** The clear photo, the same size as the canvas being drawn. */
  photo: HTMLCanvasElement;
  seconds: number;
  settings: Settings;
  /** Changes with each photo, so random effects differ between photos. */
  seed: number;
}

/** Copies a photo to a canvas of the given width, cropped to the shape the game shows. */
export function createPhotoCanvas(image: HTMLImageElement, width: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round(width / PHOTO_RATIO);
  const context = canvas.getContext("2d");
  if (context) {
    context.imageSmoothingQuality = "high";
    drawCover(context, image);
  }
  return canvas;
}

export function readProgress(seconds: number, settings: Settings): number {
  return getProgress(seconds, Number(settings.stepSeconds), Number(settings.stepCount), settings.motion === "smooth");
}

/** Moves between two sizes by equal ratios, so every step looks like a similar change. */
export function blendSizes(from: number, to: number, progress: number): number {
  return from * (to / from) ** progress;
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser can't draw to a canvas");
  return { canvas, context };
}

/** Shrinks by halves, because one big jump skips pixels in some browsers. */
function shrink(photo: HTMLCanvasElement, width: number, height: number): HTMLCanvasElement {
  let current = photo;
  while (current.width > width * 2 && current.height > height * 2) {
    const { canvas, context } = createCanvas(current.width / 2, current.height / 2);
    context.drawImage(current, 0, 0, canvas.width, canvas.height);
    current = canvas;
  }
  const { canvas, context } = createCanvas(width, height);
  context.drawImage(current, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function getPixels(canvas: HTMLCanvasElement): ImageData {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw to a canvas");
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

export function drawPhoto({ context, photo }: Frame) {
  context.drawImage(photo, 0, 0);
}

export function fillBlack({ context, photo }: Frame) {
  context.fillStyle = "black";
  context.fillRect(0, 0, photo.width, photo.height);
}

function toPixels({ x, y, width, height }: Region, photo: HTMLCanvasElement) {
  const left = Math.round(x * photo.width);
  const top = Math.round(y * photo.height);
  return {
    left,
    top,
    width: Math.round((x + width) * photo.width) - left,
    height: Math.round((y + height) * photo.height) - top,
  };
}

function orderTiles({ photo, settings, seed }: Frame, tiles: Region[]): number[] {
  if (settings.order === "random") return getShuffledOrder(tiles.length, seed);
  const pixels = settings.order === "car" ? getPixels(shrink(photo, SAMPLE_WIDTH, SAMPLE_HEIGHT)).data : null;
  return rankRegions(pixels, SAMPLE_WIDTH, SAMPLE_HEIGHT, tiles);
}

export function drawTiles(frame: Frame) {
  const { context, photo, seconds, settings } = frame;
  if (settings.cover === "blurred") {
    const small = shrink(photo, COVERED_BLUR_WIDTH, COVERED_BLUR_WIDTH / PHOTO_RATIO);
    context.imageSmoothingEnabled = true;
    context.drawImage(small, 0, 0, photo.width, photo.height);
  } else {
    fillBlack(frame);
  }
  const tiles = layoutTiles(Number(settings.total));
  const openCount = getOpenTileCount(seconds, Number(settings.start), Number(settings.every), tiles.length);
  for (const tile of orderTiles(frame, tiles).slice(0, openCount)) {
    const { left, top, width, height } = toPixels(tiles[tile], photo);
    context.drawImage(photo, left, top, width, height, left, top, width, height);
  }
}

export function drawPixels(frame: Frame) {
  const { context, photo, seconds, settings } = frame;
  const progress = readProgress(seconds, settings);
  if (progress === 1) return drawPhoto(frame);
  const columns = Math.round(blendSizes(Number(settings.startBlocks), Number(settings.endBlocks), progress));
  const small = shrink(photo, columns, columns / PHOTO_RATIO);
  if (settings.shape === "squares") {
    context.imageSmoothingEnabled = false;
    context.drawImage(small, 0, 0, photo.width, photo.height);
    return;
  }
  fillBlack(frame);
  const { data } = getPixels(small);
  const blockWidth = photo.width / small.width;
  const blockHeight = photo.height / small.height;
  for (let i = 0; i < small.width * small.height; i++) {
    const [red, green, blue] = data.subarray(i * CHANNELS);
    context.fillStyle = `rgb(${red} ${green} ${blue})`;
    context.beginPath();
    const x = ((i % small.width) + 0.5) * blockWidth;
    const y = (Math.floor(i / small.width) + 0.5) * blockHeight;
    context.arc(x, y, Math.min(blockWidth, blockHeight) / 2, 0, Math.PI * 2);
    context.fill();
  }
}

export function drawScrambled(frame: Frame) {
  const { context, photo, seconds, settings, seed } = frame;
  const across = Number(settings.across);
  const tiles = layoutTiles(across * across);
  const homeCount = Math.floor(tiles.length * readProgress(seconds, settings));
  const order = getShuffledOrder(tiles.length, seed);
  const misplaced = order.slice(homeCount);
  const place = (from: number, to: number) => {
    const source = toPixels(tiles[from], photo);
    const target = toPixels(tiles[to], photo);
    context.drawImage(
      photo, source.left, source.top, source.width, source.height,
      target.left, target.top, target.width, target.height,
    );
  };
  order.slice(0, homeCount).forEach((tile) => place(tile, tile));
  misplaced.forEach((tile, i) => place(misplaced[(i + 1) % misplaced.length], tile));
}
