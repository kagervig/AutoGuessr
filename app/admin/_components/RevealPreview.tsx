"use client";
// Shows a photo hidden by one reveal at a given moment.
import { useEffect, useRef } from "react";
import { drawReveal } from "@/app/lib/reveal-effects";
import { getRevealType, type RevealTypeId, type Settings } from "@/app/lib/reveal-types";

interface Props {
  type: RevealTypeId;
  settings: Settings;
  photo: HTMLCanvasElement;
  seconds: number;
  seed: number;
}

export function RevealPreview({ type, settings, photo, seconds, seed }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) drawReveal(canvasRef.current, photo, { type, settings }, seconds, seed);
  }, [type, settings, photo, seconds, seed]);

  return (
    <div className="relative aspect-video overflow-hidden rounded-lg bg-black" style={{ containerType: "inline-size" }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Photo hidden with ${getRevealType(type).label}`}
        className="absolute inset-0 h-full w-full"
      />
    </div>
  );
}
