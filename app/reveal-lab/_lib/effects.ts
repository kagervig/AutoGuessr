// The ways the lab can hide a photo, each with its settings and how it draws at a given moment.
import { HARDCORE_VARIANTS } from "@/app/lib/mode-config";
import {
  CHANNELS,
  blendSizes,
  drawPhoto,
  drawPixels,
  drawScrambled,
  drawTiles,
  fillBlack,
  getPixels,
  readProgress,
  type Frame,
  type Settings,
} from "@/app/lib/reveal-effects";
import { getNoise } from "@/app/lib/reveal-timing";

export interface NumberControl {
  key: string;
  label: string;
  min: number;
  max: number;
  step?: number;
}

export interface ChoiceControl {
  key: string;
  label: string;
  options: Record<string, string>;
}

export interface Effect {
  id: string;
  label: string;
  description: string;
  controls: (NumberControl | ChoiceControl)[];
  defaults: Settings;
  draw: (frame: Frame) => void;
  /** CSS filter laid over the drawing. */
  getFilter?: (seconds: number, settings: Settings) => string;
}

const BLUR_SAMPLES = 32;

const TIMING_CONTROLS = [
  { key: "stepSeconds", label: "Seconds per step", min: 1, max: 15 },
  { key: "stepCount", label: "Steps until clear", min: 2, max: 20 },
  { key: "motion", label: "Change", options: { steps: "In steps", smooth: "Smoothly" } },
];
const TIMING_DEFAULTS = { stepSeconds: 5, stepCount: 8, motion: "steps" };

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

export const EFFECTS: Effect[] = [
  {
    id: "tiles",
    label: "Tiles",
    description: "The photo is covered by tiles that open one at a time.",
    controls: [
      { key: "start", label: "Tiles open at the start", min: 0, max: 20 },
      { key: "every", label: "Seconds between tiles", min: 1, max: 15 },
      { key: "total", label: "Total tiles", min: 2, max: 48 },
      { key: "order", label: "Opening order", options: { car: "Likely car first", centre: "Centre first", random: "Random" } },
      { key: "cover", label: "Covered tiles", options: { black: "Black", blurred: "Heavy blur" } },
    ],
    defaults: HARDCORE_VARIANTS.tiles,
    draw: drawTiles,
  },
  {
    id: "pixels",
    label: "Pixelation",
    description: "The whole photo is drawn in big blocks that get smaller.",
    controls: [
      { key: "startBlocks", label: "Blocks across at the start", min: 4, max: 100 },
      { key: "endBlocks", label: "Blocks across before it clears", min: 20, max: 240 },
      { key: "shape", label: "Block shape", options: { squares: "Squares", dots: "Dots" } },
      ...TIMING_CONTROLS,
    ],
    defaults: HARDCORE_VARIANTS.pixels,
    draw: drawPixels,
  },
  {
    id: "soft-blur",
    label: "Soft blur",
    description: "An out-of-focus photo that slowly comes into focus.",
    controls: [{ key: "strength", label: "Starting strength", min: 0.5, max: 12, step: 0.5 }, ...TIMING_CONTROLS],
    defaults: { strength: 4, ...TIMING_DEFAULTS },
    draw: drawPhoto,
    getFilter: (seconds, settings) => `blur(${getBlurStrength(seconds, settings) * 100}cqw)`,
  },
  {
    id: "motion-blur",
    label: "Motion blur",
    description: "Smeared in one direction, as if the car is speeding past.",
    controls: [
      { key: "strength", label: "Starting strength", min: 2, max: 60 },
      { key: "angle", label: "Direction in degrees", min: 0, max: 180, step: 15 },
      ...TIMING_CONTROLS,
    ],
    defaults: { strength: 25, angle: 0, ...TIMING_DEFAULTS },
    draw: drawMotionBlur,
  },
  {
    id: "zoom-blur",
    label: "Zoom blur",
    description: "Smeared outwards, so the centre is always the clearest part.",
    controls: [{ key: "strength", label: "Starting strength", min: 10, max: 200, step: 10 }, ...TIMING_CONTROLS],
    defaults: { strength: 80, ...TIMING_DEFAULTS },
    draw: drawZoomBlur,
  },
  {
    id: "frosted",
    label: "Frosted glass",
    description: "Every point is scattered nearby, like looking through a bathroom window.",
    controls: [{ key: "strength", label: "Starting strength", min: 1, max: 25 }, ...TIMING_CONTROLS],
    defaults: { strength: 8, ...TIMING_DEFAULTS },
    draw: drawFrostedGlass,
  },
  {
    id: "spotlight",
    label: "Spotlight",
    description: "A circle of light in the dark that keeps growing.",
    controls: [
      { key: "size", label: "Starting width, % of photo", min: 5, max: 60 },
      { key: "path", label: "Movement", options: { wanders: "Wanders", centre: "Stays in the centre" } },
      ...TIMING_CONTROLS,
    ],
    defaults: { size: 18, path: "wanders", ...TIMING_DEFAULTS },
    draw: drawSpotlight,
  },
  {
    id: "scrambled",
    label: "Scrambled",
    description: "Pieces of the photo are mixed up, then move home.",
    controls: [{ key: "across", label: "Pieces across and down", min: 2, max: 12 }, ...TIMING_CONTROLS],
    defaults: HARDCORE_VARIANTS.scrambled,
    draw: drawScrambled,
  },
  {
    id: "blinds",
    label: "Blinds",
    description: "Narrow gaps across the whole photo that open wider.",
    controls: [
      { key: "count", label: "Number of slats", min: 3, max: 40 },
      { key: "startOpen", label: "Open at the start, %", min: 1, max: 60 },
      { key: "direction", label: "Direction", options: { vertical: "Vertical", horizontal: "Horizontal" } },
      ...TIMING_CONTROLS,
    ],
    defaults: { count: 14, startOpen: 12, direction: "vertical", ...TIMING_DEFAULTS },
    draw: drawBlinds,
  },
  {
    id: "static",
    label: "TV static",
    description: "Noise covers the photo and gradually thins out.",
    controls: [
      { key: "coverage", label: "Covered at the start, %", min: 50, max: 100 },
      { key: "grain", label: "Speck size", min: 3, max: 40 },
      ...TIMING_CONTROLS,
    ],
    defaults: { coverage: 95, grain: 8, ...TIMING_DEFAULTS },
    draw: drawStatic,
  },
  {
    id: "outline",
    label: "Outline",
    description: "Only the edges show, then the photo fades in.",
    controls: [{ key: "strength", label: "Line brightness", min: 5, max: 60 }, ...TIMING_CONTROLS],
    defaults: { strength: 25, ...TIMING_DEFAULTS },
    draw: drawOutline,
  },
  {
    id: "few-colors",
    label: "Few colours",
    description: "A poster with only a few shades, which gains more over time.",
    controls: [
      { key: "levels", label: "Shades at the start", min: 2, max: 8 },
      { key: "palette", label: "Colour", options: { gray: "Black and white", color: "Full colour" } },
      ...TIMING_CONTROLS,
    ],
    defaults: { levels: 2, palette: "gray", ...TIMING_DEFAULTS },
    draw: drawFewColors,
  },
];
