// Loads the card engine that the admin card editor also uses. It is plain scripts, in public/card-engine.
export const ENGINE_SCRIPTS = [
  "lib", "makers", "fonts", "patterns", "frames", "schema", "render", "presets", "live", "expose",
] as const;

const ENGINE_PATH = "/card-engine";

export type CardEdition = "std" | "holo" | "sup" | "vin" | "sec";

export interface Maker {
  n: string;
}

/** A card's settings, as the editor saves them. Only the parts the game changes are listed. */
export interface CardDesign {
  maker: string;
  title: { text: string; year: string };
  quote: { on: boolean };
  time: { on: boolean };
  stats: { on: boolean; items: (string | number)[][] };
  rare: { n: number; of: number };
  foot: { set: string; no: string; right: string };
  layout: { spare: "photo" | "gaps" | "none" };
  move: { x: number; y: number; sh: number; halo: number; idle: "none" | "sway" | "roll" | "shine" };
}

export interface CardPhoto {
  href: string;
  w: number;
  h: number;
}

export interface CardDrawing {
  W: number;
  H: number;
}

export interface LiveCard {
  el: HTMLElement;
  set: (drawing: CardDrawing) => Promise<unknown>;
  /** Moves the light. x and y run from -0.5 to 0.5, and strength from 0 to 1. */
  target: (x: number, y: number, strength: number) => void;
}

export interface CardEngine {
  makers: Maker[];
  fonts: Record<string, { w: number[] }>;
  presets: { maker: (maker: Maker, edition: CardEdition) => CardDesign };
  builder: {
    build: (design: CardDesign, art: { photo: CardPhoto }) => CardDrawing;
    usedFonts: (design: CardDesign) => string[];
  };
  live: { make: (host: HTMLElement, options?: { onError?: (error: unknown) => void }) => LiveCard };
}

declare global {
  interface Window {
    CardEngine?: CardEngine;
  }
}

let loading: Promise<CardEngine> | null = null;

function appendToHead<T extends HTMLScriptElement | HTMLLinkElement>(element: T): Promise<void> {
  return new Promise((resolve, reject) => {
    element.onload = () => resolve();
    element.onerror = () => reject(new Error("The card engine didn't load"));
    document.head.append(element);
  });
}

function loadScript(name: string): Promise<void> {
  const script = document.createElement("script");
  script.src = `${ENGINE_PATH}/${name}.js`;
  // Downloads side by side but runs in order, because each script uses the ones before it.
  script.async = false;
  return appendToHead(script);
}

function loadStyles(): Promise<void> {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `${ENGINE_PATH}/card.css`;
  return appendToHead(link);
}

/** Loads once per page, because the scripts can't run twice. */
export function loadCardEngine(): Promise<CardEngine> {
  loading ??= Promise.all([loadStyles(), ...ENGINE_SCRIPTS.map(loadScript)]).then(() => {
    if (!window.CardEngine) throw new Error("The card engine didn't start");
    return window.CardEngine;
  });
  return loading;
}
