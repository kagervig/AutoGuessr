// The binder covers players unlock as they level up.

/** In the order they unlock. The first is everyone's. */
export const COVERS = [
  { id: "red", name: "Racing Red", level: 1, base: "#d8102f", edge: "#b3122f", spine: "#7d0a1f", rim: "#ef3d5c", ink: "#ffffff" },
  { id: "green", name: "Racing Green", level: 5, base: "#0f5a3c", edge: "#0b4a31", spine: "#062b1c", rim: "#2f8a62", ink: "#f4e6b0" },
  { id: "blue", name: "Rally Blue", level: 10, base: "#1746a8", edge: "#123a8c", spine: "#0a2259", rim: "#4a78d8", ink: "#ffd21f" },
  { id: "yellow", name: "Grand Tour Yellow", level: 20, base: "#f5b800", edge: "#d99f00", spine: "#8f6800", rim: "#ffdb5c", ink: "#17130a" },
  { id: "endurance", name: "Endurance Blue", level: 35, base: "#8fc7e8", edge: "#6fb0d6", spine: "#3b7da6", rim: "#c9e8f8", ink: "#a83200" },
  { id: "black", name: "Black and Gold", level: 50, base: "#17171a", edge: "#0e0e10", spine: "#000000", rim: "#c9a24a", ink: "#e7c267" },
] as const;
export type Cover = (typeof COVERS)[number];
export type CoverId = Cover["id"];

export function isCoverId(value: unknown): value is CoverId {
  return COVERS.some((cover) => cover.id === value);
}

/** The cover a player chose, or the first one when they haven't, or no longer can. */
export function getCover(id: string | null, level: number): Cover {
  return COVERS.find((cover) => cover.id === id && cover.level <= level) ?? COVERS[0];
}

export function getCoverStyle({ base, edge, spine, rim, ink }: Cover): React.CSSProperties {
  return {
    "--cover": base, "--cover-edge": edge, "--cover-spine": spine, "--cover-rim": rim, "--cover-ink": ink,
  } as React.CSSProperties;
}
