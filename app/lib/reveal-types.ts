// The ways Hardcore can hide a photo, with the settings an admin can change for each.

export type Settings = Record<string, number | string>;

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

const REVEAL_TYPE_IDS = [
  "tiles",
  "pixels",
  "scrambled",
  "soft_blur",
  "motion_blur",
  "zoom_blur",
  "frosted",
  "spotlight",
  "blinds",
  "static",
  "outline",
  "few_colors",
] as const;

export type RevealTypeId = (typeof REVEAL_TYPE_IDS)[number];

export interface RevealType {
  id: RevealTypeId;
  label: string;
  description: string;
  controls: (NumberControl | ChoiceControl)[];
  defaults: Settings;
  /** Stays out of the game until an admin turns it on. */
  isOffByDefault?: true;
}

/** How one round hides its photo. Saved with the round, so later changes don't affect a game in progress. */
export interface Reveal {
  type: RevealTypeId;
  settings: Settings;
}

const TIMING_CONTROLS = [
  { key: "stepSeconds", label: "Seconds per step", min: 1, max: 15 },
  { key: "stepCount", label: "Steps until clear", min: 2, max: 20 },
  { key: "motion", label: "Change", options: { steps: "In steps", smooth: "Smoothly" } },
];
const TIMING_DEFAULTS = { stepSeconds: 5, stepCount: 8, motion: "steps" };

export const REVEAL_TYPES: RevealType[] = [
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
    defaults: { start: 3, every: 4, total: 14, order: "car", cover: "black" },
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
    defaults: { startBlocks: 45, endBlocks: 120, shape: "squares", stepSeconds: 2, stepCount: 10, motion: "steps" },
  },
  {
    id: "scrambled",
    label: "Scrambled",
    description: "Pieces of the photo are mixed up, then move home.",
    controls: [{ key: "across", label: "Pieces across and down", min: 2, max: 12 }, ...TIMING_CONTROLS],
    defaults: { across: 5, stepSeconds: 2, stepCount: 10, motion: "steps" },
  },
  {
    id: "soft_blur",
    label: "Soft blur",
    description: "An out-of-focus photo that slowly comes into focus.",
    controls: [{ key: "strength", label: "Starting strength", min: 0.5, max: 12, step: 0.5 }, ...TIMING_CONTROLS],
    defaults: { strength: 4, ...TIMING_DEFAULTS },
    isOffByDefault: true,
  },
  {
    id: "motion_blur",
    label: "Motion blur",
    description: "Smeared in one direction, as if the car is speeding past.",
    controls: [
      { key: "strength", label: "Starting strength", min: 2, max: 60 },
      { key: "angle", label: "Direction in degrees", min: 0, max: 180, step: 15 },
      ...TIMING_CONTROLS,
    ],
    defaults: { strength: 25, angle: 0, ...TIMING_DEFAULTS },
    isOffByDefault: true,
  },
  {
    id: "zoom_blur",
    label: "Zoom blur",
    description: "Smeared outwards, so the centre is always the clearest part.",
    controls: [{ key: "strength", label: "Starting strength", min: 10, max: 200, step: 10 }, ...TIMING_CONTROLS],
    defaults: { strength: 80, ...TIMING_DEFAULTS },
    isOffByDefault: true,
  },
  {
    id: "frosted",
    label: "Frosted glass",
    description: "Every point is scattered nearby, like looking through a bathroom window.",
    controls: [{ key: "strength", label: "Starting strength", min: 1, max: 25 }, ...TIMING_CONTROLS],
    defaults: { strength: 8, ...TIMING_DEFAULTS },
    isOffByDefault: true,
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
    isOffByDefault: true,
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
    isOffByDefault: true,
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
    isOffByDefault: true,
  },
  {
    id: "outline",
    label: "Outline",
    description: "Only the edges show, then the photo fades in.",
    controls: [{ key: "strength", label: "Line brightness", min: 5, max: 60 }, ...TIMING_CONTROLS],
    defaults: { strength: 25, ...TIMING_DEFAULTS },
    isOffByDefault: true,
  },
  {
    id: "few_colors",
    label: "Few colours",
    description: "A poster with only a few shades, which gains more over time.",
    controls: [
      { key: "levels", label: "Shades at the start", min: 2, max: 8 },
      { key: "palette", label: "Colour", options: { gray: "Black and white", color: "Full colour" } },
      ...TIMING_CONTROLS,
    ],
    defaults: { levels: 2, palette: "gray", ...TIMING_DEFAULTS },
    isOffByDefault: true,
  },
];

export function getRevealType(id: RevealTypeId): RevealType {
  return REVEAL_TYPES.find((type) => type.id === id)!;
}

export function isRevealTypeId(id: unknown): id is RevealTypeId {
  return REVEAL_TYPE_IDS.some((known) => known === id);
}

function isValidSetting(control: NumberControl | ChoiceControl, value: unknown): boolean {
  if ("options" in control) return typeof value === "string" && Object.hasOwn(control.options, value);
  return (
    typeof value === "number" &&
    value >= control.min &&
    value <= control.max &&
    (value - control.min) % (control.step ?? 1) === 0
  );
}

/** Explains what is wrong with the settings, or returns null when they can be used. */
export function getSettingsError(id: RevealTypeId, settings: unknown): string | null {
  if (typeof settings !== "object" || settings === null) return "Settings are missing";
  const { controls } = getRevealType(id);
  const values = settings as Record<string, unknown>;
  const unknownKey = Object.keys(values).find((key) => !controls.some((control) => control.key === key));
  if (unknownKey) return `Unknown setting: ${unknownKey}`;
  const invalid = controls.find((control) => !isValidSetting(control, values[control.key]));
  if (invalid) return `${invalid.label} isn't a valid value`;
  if (id === "tiles" && Number(values.start) >= Number(values.total)) {
    return "At least one tile must start covered";
  }
  return null;
}
