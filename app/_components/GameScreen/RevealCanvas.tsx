"use client";
// Hardcore cover that hides the image and clears it step by step.
import { useEffect, useRef, useState } from "react";
import { getRevealTiming } from "@/app/lib/hardcore-reveal";
import { createPhotoCanvas, drawReveal } from "@/app/lib/reveal-effects";
import type { Reveal } from "@/app/lib/reveal-types";
import { createSeededRandom } from "@/app/lib/seeded-random";

const CANVAS_WIDTH = 960;
const REDRAW_MS = 100;

interface Props {
  image: HTMLImageElement;
  reveal: Reveal;
  step: number;
}

export function RevealCanvas({ image, reveal, step }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [photo] = useState(() => createPhotoCanvas(image, CANVAS_WIDTH));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { stepSeconds } = getRevealTiming(reveal);
    const seed = Math.floor(createSeededRandom(image.src)() * 2 ** 31);
    const startedAt = Date.now();
    const draw = () => {
      const secondsIntoStep = Math.min((Date.now() - startedAt) / 1000, stepSeconds);
      drawReveal(canvas, photo, reveal, (step - 1) * stepSeconds + secondsIntoStep, seed);
    };
    draw();
    const movesBetweenSteps = reveal.settings.motion === "smooth" || reveal.settings.path === "wanders";
    if (!movesBetweenSteps) return;
    const timer = setInterval(draw, REDRAW_MS);
    return () => clearInterval(timer);
  }, [image, photo, reveal, step]);

  return (
    <div className="absolute inset-0 bg-black pointer-events-none" style={{ containerType: "inline-size" }}>
      <canvas ref={canvasRef} data-testid="reveal" data-type={reveal.type} className="w-full h-full" />
    </div>
  );
}
