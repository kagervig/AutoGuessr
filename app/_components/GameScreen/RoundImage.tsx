"use client";
// Animated car image card with the Hardcore reveal and round label.
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import Image from "next/image";
import type { RevealVariant } from "@/app/lib/mode-config";
import { ROUND_IMAGE_SIZES, roundImageLoader } from "@/app/lib/round-image";
import { MosaicReveal } from "./MosaicReveal";
import { TileReveal } from "./TileReveal";

interface Props {
  imageUrl: string;
  currentIndex: number;
  roundState: "answering" | "revealed";
  /** Set in Hardcore, where the image starts covered. */
  reveal?: { variant: RevealVariant; step: number };
}

export function RoundImage({ imageUrl, currentIndex, roundState, reveal }: Props) {
  const [prevImageUrl, setPrevImageUrl] = useState(imageUrl);
  const [hasError, setHasError] = useState(false);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);

  if (imageUrl !== prevImageUrl) {
    setPrevImageUrl(imageUrl);
    setHasError(false);
    setLoadedImage(null);
  }

  const Reveal = reveal?.variant === "mosaic" ? MosaicReveal : TileReveal;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={currentIndex}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 1.02 }}
        className="relative rounded-2xl overflow-hidden aspect-video bg-card border border-white/10 shadow-xl"
      >
        <Image
          loader={roundImageLoader}
          src={imageUrl}
          alt="Identify this car"
          fill
          priority
          sizes={ROUND_IMAGE_SIZES}
          className="absolute inset-0 w-full h-full object-cover"
          draggable={false}
          crossOrigin={reveal && "anonymous"}
          onLoad={(e) => setLoadedImage(e.currentTarget)}
          onError={() => setHasError(true)}
        />

        {/* Image fallback bg */}
        <div className="absolute inset-0 -z-10 flex items-center justify-center bg-card">
          {hasError && <span className="text-sm text-muted-foreground">Image unavailable</span>}
        </div>

        {reveal && roundState === "answering" && !hasError && (
          loadedImage
            ? <Reveal image={loadedImage} step={reveal.step} />
            : <div data-testid="reveal-pending" className="absolute inset-0 bg-black" />
        )}

        {/* Round label */}
        <div className="absolute top-4 left-4 glass-panel px-3 py-1 rounded-full text-xs font-bold tracking-widest text-white/70 uppercase">
          {reveal ? "Hardcore" : `Round ${currentIndex + 1}`}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
