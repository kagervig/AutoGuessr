"use client";
// Hardcore cover that shows the image as large blocks, which get finer at each step.
import { useEffect, useRef } from "react";
import { drawCover } from "@/app/lib/hardcore-reveal";
import { MOSAIC_COLUMNS } from "@/app/lib/mode-config";

const IMAGE_RATIO = 16 / 9;

interface Props {
  image: HTMLImageElement;
  step: number;
}

export function MosaicReveal({ image, step }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const columns = MOSAIC_COLUMNS[step - 1];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !columns) return;
    // One canvas pixel per block; CSS then stretches them without smoothing.
    canvas.width = columns;
    canvas.height = Math.round(columns / IMAGE_RATIO);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.imageSmoothingQuality = "high";
    drawCover(context, image);
  }, [image, columns]);

  if (!columns) return null;
  return (
    <canvas
      ref={canvasRef}
      data-testid="mosaic"
      className="absolute inset-0 w-full h-full bg-black pointer-events-none"
      style={{ imageRendering: "pixelated" }}
    />
  );
}
