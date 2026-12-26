"use client";
// Hardcore cover that hides the image in one of several ways and clears it step by step.
import { useEffect, useRef, useState } from "react";
import { getRevealTiming } from "@/app/lib/hardcore-reveal";
import { HARDCORE_VARIANTS, type RevealVariant } from "@/app/lib/mode-config";
import { createPhotoCanvas, drawPixels, drawScrambled, drawTiles, type Frame } from "@/app/lib/reveal-effects";
import { createSeededRandom } from "@/app/lib/seeded-random";

const CANVAS_WIDTH = 960;

const DRAWERS: Record<RevealVariant, (frame: Frame) => void> = {
  tiles: drawTiles,
  pixels: drawPixels,
  scrambled: drawScrambled,
};

interface Props {
  image: HTMLImageElement;
  variant: RevealVariant;
  step: number;
}

export function RevealCanvas({ image, variant, step }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [photo] = useState(() => createPhotoCanvas(image, CANVAS_WIDTH));

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    // Setting the size also clears the canvas and resets its drawing state.
    canvas.width = photo.width;
    canvas.height = photo.height;
    DRAWERS[variant]({
      context,
      photo,
      seconds: (step - 1) * getRevealTiming(variant).stepSeconds,
      settings: HARDCORE_VARIANTS[variant],
      seed: Math.floor(createSeededRandom(image.src)() * 2 ** 31),
    });
  }, [image, photo, variant, step]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="reveal"
      data-variant={variant}
      className="absolute inset-0 w-full h-full bg-black pointer-events-none"
    />
  );
}
