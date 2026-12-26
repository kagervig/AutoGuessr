// Draws a hidden photo onto a canvas. Shared by Hardcore and its admin preview, so both look the same.
import { drawCover, rankRegions, type Region } from "./hardcore-reveal";
import { getNoise, getOpenTileCount, getProgress, getShuffledOrder, layoutTiles } from "./reveal-timing";
import type { Reveal, RevealTypeId, Settings } from "./reveal-types";

const CHANNELS = 4;
const SAMPLE_WIDTH = 96;
const SAMPLE_HEIGHT = 54;
const COVERED_BLUR_WIDTH = 14;
const PHOTO_RATIO = 16 / 9;
const BLUR_SAMPLES = 32;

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

function readProgress(seconds: number, settings: Settings): number {
  return getProgress(seconds, Number(settings.stepSeconds), Number(settings.stepCount), settings.motion === "smooth");
}

/** Moves between two sizes by equal ratios, so every step looks like a similar change. */
function blendSizes(from: number, to: number, progress: number): number {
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

function getPixels(canvas: HTMLCanvasElement): ImageData {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw to a canvas");
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function drawPhoto({ context, photo }: Frame) {
  context.drawImage(photo, 0, 0);
}

function fillBlack({ context, photo }: Frame) {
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

function drawTiles(frame: Frame) {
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

function drawPixels(frame: Frame) {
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

function drawScrambled(frame: Frame) {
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

/** Averages many slightly moved copies of the photo. */
function drawAveraged({ context, photo }: Frame, placeCopy: (position: number) => void) {
  for (let i = 0; i < BLUR_SAMPLES; i++) {
    context.save();
    context.globalAlpha = 1 / (i + 1);
    placeCopy(i / (BLUR_SAMPLES - 1) - 0.5);
    context.drawImage(photo, 0, 0);
    context.restore();
  }
}

/** Blur strength as a fraction of the photo's width. */
function getBlurStrength(seconds: number, settings: Settings): number {
  return (Number(settings.strength) / 100) * (1 - readProgress(seconds, settings));
}

function drawMotionBlur(frame: Frame) {
  const { context, photo, seconds, settings } = frame;
  const length = getBlurStrength(seconds, settings) * photo.width;
  if (length === 0) return drawPhoto(frame);
  drawPhoto(frame);
  const angle = (Number(settings.angle) * Math.PI) / 180;
  drawAveraged(frame, (position) =>
    context.translate(Math.cos(angle) * length * position, Math.sin(angle) * length * position),
  );
}

function drawZoomBlur(frame: Frame) {
  const { context, photo, seconds, settings } = frame;
  const strength = getBlurStrength(seconds, settings);
  if (strength === 0) return drawPhoto(frame);
  drawAveraged(frame, (position) => {
    const scale = 1 + strength * (position + 0.5);
    context.translate(photo.width / 2, photo.height / 2);
    context.scale(scale, scale);
    context.translate(-photo.width / 2, -photo.height / 2);
  });
}

function drawFrostedGlass(frame: Frame) {
  const { context, photo, seconds, settings, seed } = frame;
  const reach = getBlurStrength(seconds, settings) * photo.width;
  if (reach === 0) return drawPhoto(frame);
  const { width, height } = photo;
  const source = new Uint32Array(getPixels(photo).data.buffer);
  const output = context.createImageData(width, height);
  const target = new Uint32Array(output.data.buffer);
  for (let i = 0; i < target.length; i++) {
    const x = Math.round((i % width) + (getNoise(i, seed) - 0.5) * 2 * reach);
    const y = Math.round(Math.floor(i / width) + (getNoise(i, seed + 1) - 0.5) * 2 * reach);
    target[i] = source[Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))];
  }
  context.putImageData(output, 0, 0);
}

function drawSpotlight(frame: Frame) {
  const { context, photo, seconds, settings } = frame;
  const progress = readProgress(seconds, settings);
  if (progress === 1) return drawPhoto(frame);
  fillBlack(frame);
  const fullRadius = Math.hypot(photo.width, photo.height) / 2;
  const radius = blendSizes((Number(settings.size) / 200) * photo.width, fullRadius, progress);
  const isWandering = settings.path === "wanders";
  const x = photo.width * (0.5 + (isWandering ? 0.3 * Math.sin(seconds * 0.9) : 0));
  const y = photo.height * (0.5 + (isWandering ? 0.25 * Math.sin(seconds * 1.3) : 0));
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.clip();
  drawPhoto(frame);
  context.restore();
}

function drawBlinds(frame: Frame) {
  const { context, photo, seconds, settings } = frame;
  fillBlack(frame);
  const progress = readProgress(seconds, settings);
  const start = Number(settings.startOpen) / 100;
  const open = start + (1 - start) * progress;
  const count = Number(settings.count);
  const isVertical = settings.direction === "vertical";
  const size = (isVertical ? photo.width : photo.height) / count;
  for (let i = 0; i < count; i++) {
    const offset = i * size;
    const [x, y, width, height] = isVertical
      ? [offset, 0, size * open, photo.height]
      : [0, offset, photo.width, size * open];
    context.drawImage(photo, x, y, width, height, x, y, width, height);
  }
}

function drawStatic(frame: Frame) {
  const { context, photo, seconds, settings, seed } = frame;
  drawPhoto(frame);
  const coverage = (Number(settings.coverage) / 100) * (1 - readProgress(seconds, settings));
  const grain = Math.max(1, (Number(settings.grain) / 1000) * photo.width);
  const columns = Math.ceil(photo.width / grain);
  const rows = Math.ceil(photo.height / grain);
  for (let i = 0; i < columns * rows; i++) {
    if (getNoise(i, seed) >= coverage) continue;
    const level = Math.floor(getNoise(i, seed + 1) * 256);
    context.fillStyle = `rgb(${level} ${level} ${level})`;
    context.fillRect((i % columns) * grain, Math.floor(i / columns) * grain, grain + 1, grain + 1);
  }
}

function drawOutline(frame: Frame) {
  const { context, photo, seconds, settings } = frame;
  const { width, height } = photo;
  const { data } = getPixels(photo);
  const brightness = new Float32Array(width * height);
  for (let i = 0; i < brightness.length; i++) {
    brightness[i] = (data[i * CHANNELS] + data[i * CHANNELS + 1] + data[i * CHANNELS + 2]) / 3;
  }
  const output = context.createImageData(width, height);
  const strength = Number(settings.strength) / 10;
  for (let i = 0; i < brightness.length; i++) {
    const x = i % width;
    const isInside = x > 0 && x < width - 1 && i >= width && i < brightness.length - width;
    const edge = isInside
      ? Math.hypot(brightness[i + 1] - brightness[i - 1], brightness[i + width] - brightness[i - width])
      : 0;
    output.data.fill(edge * strength, i * CHANNELS, i * CHANNELS + 3);
    output.data[i * CHANNELS + 3] = 255;
  }
  context.putImageData(output, 0, 0);
  context.globalAlpha = readProgress(seconds, settings);
  drawPhoto(frame);
}

function drawFewColors(frame: Frame) {
  const { context, photo, seconds, settings } = frame;
  const progress = readProgress(seconds, settings);
  if (progress === 1) return drawPhoto(frame);
  const levels = Math.round(blendSizes(Number(settings.levels), 24, progress));
  const image = getPixels(photo);
  const { data } = image;
  const flatten = (value: number) => (Math.round((value / 255) * (levels - 1)) / (levels - 1)) * 255;
  for (let i = 0; i < data.length; i += CHANNELS) {
    const gray = (data[i] + data[i + 1] + data[i + 2]) / 3;
    for (let channel = 0; channel < 3; channel++) {
      data[i + channel] = flatten(settings.palette === "gray" ? gray : data[i + channel]);
    }
  }
  context.putImageData(image, 0, 0);
}

const DRAWERS: Record<RevealTypeId, (frame: Frame) => void> = {
  tiles: drawTiles,
  pixels: drawPixels,
  scrambled: drawScrambled,
  soft_blur: drawPhoto,
  motion_blur: drawMotionBlur,
  zoom_blur: drawZoomBlur,
  frosted: drawFrostedGlass,
  spotlight: drawSpotlight,
  blinds: drawBlinds,
  static: drawStatic,
  outline: drawOutline,
  few_colors: drawFewColors,
};

/** Draws the photo as it looks at a given moment. The canvas's parent must be a CSS size container. */
export function drawReveal(canvas: HTMLCanvasElement, photo: HTMLCanvasElement, { type, settings }: Reveal, seconds: number, seed: number) {
  const context = canvas.getContext("2d");
  if (!context) return;
  // Setting the size also clears the canvas and resets its drawing state.
  canvas.width = photo.width;
  canvas.height = photo.height;
  canvas.style.filter = type === "soft_blur" ? `blur(${getBlurStrength(seconds, settings) * 100}cqw)` : "";
  DRAWERS[type]({ context, photo, seconds, settings, seed });
}
