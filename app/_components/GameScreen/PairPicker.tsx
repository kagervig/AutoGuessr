"use client";
// Higher or Lower round: two car photos, where the player picks the older one.
import { useEffect } from "react";
import Image from "next/image";
import { cancelImageLoad, preloadRoundImage, ROUND_IMAGE_SIZES, roundImageLoader } from "@/app/lib/round-image";
import { cn } from "@/app/lib/utils";
import { SubmitError } from "./SubmitError";

export interface PairCar {
  vehicleId: string;
  imageUrl: string;
}

const CAR_LABELS = ["First car", "Second car"];

interface Props {
  pair: PairCar[];
  nextPair?: PairCar[];
  selectedId: string | null;
  isDisabled: boolean;
  hasSubmitError: boolean;
  onPick: (vehicleId: string) => void;
  onRetry: () => void;
}

export function PairPicker({ pair, nextPair, selectedId, isDisabled, hasSubmitError, onPick, onRetry }: Props) {
  // Most games end long before the last pair, so only the next one is worth loading early.
  useEffect(() => {
    const images = (nextPair ?? []).map((car) => preloadRoundImage(car.imageUrl));
    return () => images.forEach(cancelImageLoad);
  }, [nextPair]);

  return (
    <div className="space-y-4">
      <h1 className="text-center text-xl font-black tracking-widest uppercase">Which car is older?</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {pair.map((car, i) => (
          <button
            key={car.vehicleId}
            onClick={() => onPick(car.vehicleId)}
            disabled={isDisabled}
            aria-pressed={selectedId === car.vehicleId}
            className={cn(
              "relative rounded-2xl overflow-hidden aspect-video bg-card border-2 shadow-xl transition-colors",
              selectedId === car.vehicleId ? "border-primary" : "border-white/10 enabled:hover:border-primary/60",
            )}
          >
            <Image
              loader={roundImageLoader}
              src={car.imageUrl}
              alt={CAR_LABELS[i]}
              fill
              priority
              sizes={ROUND_IMAGE_SIZES}
              className="object-cover"
              draggable={false}
            />
          </button>
        ))}
      </div>
      {hasSubmitError && <SubmitError onRetry={onRetry} />}
    </div>
  );
}
