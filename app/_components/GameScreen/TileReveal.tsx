"use client";
// Hardcore cover made of black tiles, which open from the most interesting part of the image outwards.
import { useState } from "react";
import { getCoverCrop, rankTiles } from "@/app/lib/hardcore-reveal";
import { TILE_REVEAL } from "@/app/lib/mode-config";

const IMAGE_RATIO = 16 / 9;
const SAMPLE_SIZE = 16;

interface Props {
  image: HTMLImageElement;
  step: number;
}

function readPixels(image: HTMLImageElement): Uint8ClampedArray | null {
  const canvas = document.createElement("canvas");
  canvas.width = TILE_REVEAL.columns * SAMPLE_SIZE;
  canvas.height = TILE_REVEAL.rows * SAMPLE_SIZE;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const crop = getCoverCrop(image.naturalWidth, image.naturalHeight, IMAGE_RATIO);
  try {
    context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height).data;
  } catch {
    // The browser blocks pixel reads from hosts that don't allow them; tiles then open from the centre.
    return null;
  }
}

export function TileReveal({ image, step }: Props) {
  const [order] = useState(() => rankTiles(readPixels(image), SAMPLE_SIZE));
  const openTiles = new Set(order.slice(0, TILE_REVEAL.openTiles[step - 1]));

  return (
    <div
      className="absolute -inset-px grid pointer-events-none"
      style={{
        gridTemplateColumns: `repeat(${TILE_REVEAL.columns}, 1fr)`,
        gridTemplateRows: `repeat(${TILE_REVEAL.rows}, 1fr)`,
      }}
    >
      {order.map((_, tile) => (
        <div
          key={tile}
          data-testid={openTiles.has(tile) ? "open-tile" : "covered-tile"}
          className="bg-black transition-opacity duration-500"
          style={{ opacity: openTiles.has(tile) ? 0 : 1 }}
        />
      ))}
    </div>
  );
}
