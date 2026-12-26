"use client";
// Draws one effect over a photo at a given moment.
import { useEffect, useRef } from "react";
import type { Settings } from "@/app/lib/reveal-effects";
import type { Effect } from "../_lib/effects";

interface Props {
  effect: Effect;
  settings: Settings;
  photo: HTMLCanvasElement;
  seconds: number;
  seed: number;
}

export function EffectCanvas({ effect, settings, photo, seconds, seed }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    // Setting the size also clears the canvas and resets its drawing state.
    canvas.width = photo.width;
    canvas.height = photo.height;
    effect.draw({ context, photo, seconds, settings, seed });
  }, [effect, settings, photo, seconds, seed]);

  return (
    <div className="relative aspect-video overflow-hidden rounded-xl bg-black" style={{ containerType: "inline-size" }}>
      <canvas
        ref={canvasRef}
        aria-label={`Photo hidden with ${effect.label}`}
        className="absolute inset-0 h-full w-full"
        style={{ filter: effect.getFilter?.(seconds, settings) }}
      />
    </div>
  );
}
