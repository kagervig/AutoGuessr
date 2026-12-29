// Draws a finished card into the page with the card engine.
import type { CardVehicle } from "@/app/_hooks/useDailyChallengeSession";
import { createCardDesign } from "./card-design";
import { loadCardEngine } from "./card-engine";
import type { CardDesign, CardEngine, LiveCard } from "./card-engine";

/** How wide the engine draws a card, in pixels. Pages scale it from there. */
export const DESIGN_WIDTH = 360;

interface CardDetails {
  vehicle: CardVehicle;
  photo: HTMLImageElement;
  cardNumber: number;
  cardCount: number;
}

function loadFonts(engine: CardEngine, design: CardDesign): Promise<unknown> {
  return Promise.all(
    engine.builder.usedFonts(design).flatMap((id) =>
      engine.fonts[id].w.map((weight) => document.fonts.load(`${weight} 16px "ag-${id}"`)),
    ),
  );
}

/** Resolves once the card is ready to show, or with null when its maker has no design. */
export async function drawCard(
  host: HTMLElement, { vehicle, photo, cardNumber, cardCount }: CardDetails,
): Promise<LiveCard | null> {
  const engine = await loadCardEngine();
  const design = createCardDesign(engine, vehicle, { cardNumber, cardCount });
  if (!design || !photo.naturalWidth) return null;

  const drawing = engine.builder.build(design, {
    photo: { href: photo.currentSrc, w: photo.naturalWidth, h: photo.naturalHeight },
  });
  let failure: unknown = null;
  const card = engine.live.make(host, { onError: (error) => { failure = error; } });
  await Promise.all([card.set(drawing), loadFonts(engine, design)]);
  if (failure) throw failure;
  return card;
}
