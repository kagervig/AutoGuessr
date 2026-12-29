// The foil colours the daily pack can come in, and which one is used on a given day.
import type { CSSProperties } from "react";

interface Foil {
  label: string;
  /** From the darkest fold of the foil to its brightest. */
  deep: string;
  mid: string;
  light: string;
  shine: string;
  /** Printing on the foil, and the text on top of that printing. */
  ink: string;
  paper: string;
  /** How strongly the foil catches the light. Lower where the printing is white. */
  glare: number;
}

export const PACK_FOILS = {
  silver: { label: "Silver", deep: "#858d9b", mid: "#a5adba", light: "#e6eaf1", shine: "#fbfcff", ink: "#1a1d22", paper: "#ffffff", glare: 0.95 },
  red: { label: "Red", deep: "#7a0519", mid: "#b30d2c", light: "#d81c3f", shine: "#ee4560", ink: "#ffffff", paper: "#7a0519", glare: 0.4 },
  gold: { label: "Gold", deep: "#b07a00", mid: "#d9a114", light: "#ffd758", shine: "#fff1b8", ink: "#241800", paper: "#fff1b8", glare: 0.8 },
  blue: { label: "Blue", deep: "#0a1f78", mid: "#1a3fc4", light: "#2f62ec", shine: "#5a8bff", ink: "#ffffff", paper: "#0a1f78", glare: 0.4 },
  green: { label: "Green", deep: "#06401e", mid: "#0b6b33", light: "#128546", shine: "#2ea563", ink: "#ffffff", paper: "#06401e", glare: 0.4 },
  black: { label: "Black", deep: "#0c0c0f", mid: "#1f1f25", light: "#34343d", shine: "#5a5a66", ink: "#ffffff", paper: "#0c0c0f", glare: 0.35 },
} satisfies Record<string, Foil>;

export type PackColor = keyof typeof PACK_FOILS;

export const PACK_COLORS = Object.keys(PACK_FOILS) as PackColor[];
export const DEFAULT_PACK_COLORS: PackColor[] = ["silver"];

const MS_PER_DAY = 86_400_000;

/** A list an admin can save: at least one known colour, with none repeated. */
export function isPackColorList(value: unknown): value is PackColor[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    new Set(value).size === value.length &&
    value.every((color) => PACK_COLORS.includes(color))
  );
}

/** One colour stays put. Several take turns, a day each, so everyone sees the same pack. */
export function pickPackColor(colors: PackColor[], date: string): PackColor {
  const day = Math.floor(Date.parse(date) / MS_PER_DAY);
  return colors[Number.isNaN(day) ? 0 : day % colors.length];
}

/** The CSS variables that colour a wrapper and everything printed on it. */
export function getFoilStyle(color: PackColor): CSSProperties {
  const { deep, mid, light, shine, ink, paper, glare } = PACK_FOILS[color];
  return {
    "--foil-deep": deep,
    "--foil-mid": mid,
    "--foil-light": light,
    "--foil-shine": shine,
    "--foil-ink": ink,
    "--foil-paper": paper,
    "--foil-glare": `rgba(255, 255, 255, ${glare})`,
  } as CSSProperties;
}
