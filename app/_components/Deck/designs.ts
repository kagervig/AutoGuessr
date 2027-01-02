// Draws makers' card designs one at a time and keeps them, so a card that leaves the page and returns isn't redrawn.
import { getImageProps } from "next/image";
import type { CardVehicle } from "@/app/_hooks/useDailyChallengeSession";
import { roundImageLoader } from "@/app/lib/round-image";
import { drawCard } from "../DailyPack/draw-card";
import type { LiveCard } from "../DailyPack/card-engine";

/** Large enough for a card in a pocket, and for the same card once it is opened. */
export const PHOTO_SIZES = "240px";

export interface DesignDetails {
  vehicle: CardVehicle;
  imageUrl: string;
  cardNumber: number;
  cardCount: number;
}

export interface Design {
  /** Holds the drawing. It can only be in one place on the page at a time. */
  element: HTMLElement;
  /** Null when the maker has no design, or it couldn't be drawn. */
  card: Promise<LiveCard | null>;
}

const designs = new Map<string, Design>();
let lastDrawing: Promise<unknown> = Promise.resolve();

export function getDesign(details: DesignDetails): Design {
  const { vehicle, imageUrl, cardNumber, cardCount } = details;
  const key = [imageUrl, vehicle.make, vehicle.model, vehicle.year, cardNumber, cardCount].join("|");
  const known = designs.get(key);
  if (known) {
    // A Map keeps its order, so this moves the design to the recently used end.
    designs.delete(key);
    designs.set(key, known);
    return known;
  }

  const element = document.createElement("div");
  const card = lastDrawing.then(() => (designs.has(key) ? draw(element, details) : null)).catch((error: unknown) => {
    console.warn("[Deck] Couldn't draw a card, so the plain one is used.", error);
    return null;
  });
  lastDrawing = card;
  const design = { element, card };
  designs.set(key, design);
  return design;
}

/** Frees all but the most recently used designs. Each takes about 9 MB, and phones limit how much a page can hold. */
export function releaseDesigns(limit: number): void {
  let excess = designs.size - limit;
  for (const [key, { element }] of designs) {
    if (excess <= 0) return;
    if (element.isConnected) continue;
    // Safari holds on to a canvas's memory until it is resized.
    for (const canvas of element.querySelectorAll("canvas")) canvas.width = canvas.height = 0;
    designs.delete(key);
    excess -= 1;
  }
}

async function draw(element: HTMLElement, details: DesignDetails): Promise<LiveCard | null> {
  const photo = await loadPhoto(details.imageUrl);
  return drawCard(element, { ...details, photo });
}

/** Asks for the same file as the photo on the plain card, so it is only downloaded once. */
async function loadPhoto(url: string): Promise<HTMLImageElement> {
  const { props } = getImageProps({ loader: roundImageLoader, src: url, alt: "", fill: true, sizes: PHOTO_SIZES });
  const photo = new Image();
  photo.sizes = props.sizes ?? "";
  photo.srcset = props.srcSet ?? "";
  photo.src = props.src;
  await photo.decode();
  return photo;
}
