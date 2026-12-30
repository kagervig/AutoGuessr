// The back of every card, as one picture. Its design is in docs/card-back.json, which the card builder can open and export.
import Image from "next/image";

/** About the widest a card is held up. */
const SIZES = "360px";

/** Fills the element around it, which is the size and shape of the card. */
export function CardBack() {
  // Cards can be dragged, which would otherwise start dragging the picture.
  return <Image src="/card-back.webp" alt="" fill sizes={SIZES} loading="eager" draggable={false} />;
}
