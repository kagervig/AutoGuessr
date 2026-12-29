// The colours and outline every avatar is drawn with.
import type { ReactNode } from "react";

export const INK = "#17130a";
export const CREAM = "#f6ecd2";
export const STEEL = "#cfd5dc";
export const DARK = "#30343d";
export const RED = "#e2453b";
export const GOLD = "#ffc400";
export const LEATHER = "#8a4b20";
export const GLASS = "#7fd0f2";
export const outline = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export interface AvatarArt {
  /** The colour behind the drawing. */
  enamel: string;
  art: ReactNode;
}

/** Evenly spaced angles around a wheel. */
export function getAngles(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i * 360) / count);
}
