"use client";
// The face of a card once its car is known. A maker's design can be drawn over it, into the last element.
import { useState, type Ref } from "react";
import Image from "next/image";
import type { CardVehicle } from "@/app/_hooks/useDailyChallengeSession";
import { RARITIES } from "@/app/lib/constants";
import type { Reveal } from "@/app/lib/reveal-types";
import { RevealCanvas } from "../GameScreen/RevealCanvas";
import { ROUND_IMAGE_SIZES, roundImageLoader } from "@/app/lib/round-image";
import styles from "./DailyPack.module.css";

export const RARITY_LABELS: Record<CardVehicle["rarity"], string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  ultra_rare: "Ultra rare",
};

interface FinishedFaceProps {
  faceRef?: Ref<HTMLDivElement>;
  /** Null when the car has since been deleted. */
  vehicle: CardVehicle | null;
  label: string;
  imageUrl: string;
  /** Which size of the photo to load, for a card that isn't drawn large. */
  photoSizes?: string;
  cardNumber: number;
  cardCount: number;
  setName?: string;
}

export function FinishedFace({ faceRef, vehicle, label, imageUrl, photoSizes, cardNumber, cardCount, setName = "Daily Pack" }: FinishedFaceProps) {
  return (
    <div ref={faceRef} className={styles.finished} data-rarity={vehicle?.rarity ?? "common"}>
      <header>
        <b>{vehicle?.make ?? label}</b>
        {vehicle && <span>{vehicle.year}</span>}
      </header>
      <CardPhoto url={imageUrl} alt={label} sizes={photoSizes} />
      {vehicle && (
        <div className={styles.lower}>
          <b>{vehicle.model}</b>
          <dl>
            <div>
              <dt>From</dt>
              <dd>{vehicle.countryOfOrigin}</dd>
            </div>
            <div>
              <dt>Rarity</dt>
              <dd>
                {RARITY_LABELS[vehicle.rarity]}
                <span className={styles.pips} aria-hidden="true">
                  {RARITIES.map((rarity, i) => (
                    <i key={rarity} data-on={i <= RARITIES.indexOf(vehicle.rarity)} />
                  ))}
                </span>
              </dd>
            </div>
          </dl>
        </div>
      )}
      <footer>
        <span>AutoGuessr {setName}</span>
        <span>{cardNumber}/{cardCount}</span>
      </footer>
      <i className={styles.glare} />
      <div className={styles.design} data-design />
    </div>
  );
}

export interface PhotoCover {
  reveal: Reveal;
  step: number;
  /** Clears step by step while its round is being played, and is otherwise black. */
  isActive: boolean;
}

interface CardPhotoProps {
  url: string;
  alt: string;
  sizes?: string;
  onSettled?: () => void;
  /** Hardcore only: hides the photo until the car is answered. */
  cover?: PhotoCover;
}

export function CardPhoto({ url, alt, sizes = ROUND_IMAGE_SIZES, onSettled, cover }: CardPhotoProps) {
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [hasError, setHasError] = useState(false);

  return (
    <div className={styles.photo}>
      {url && (
        <Image
          loader={roundImageLoader}
          src={url}
          alt={alt}
          fill
          loading="eager"
          sizes={sizes}
          className="object-cover"
          draggable={false}
          crossOrigin={cover && "anonymous"}
          onLoad={(e) => {
            setLoadedImage(e.currentTarget);
            onSettled?.();
          }}
          onError={() => {
            setHasError(true);
            onSettled?.();
          }}
        />
      )}
      {cover && cover.isActive && loadedImage && !hasError ? (
        <RevealCanvas image={loadedImage} reveal={cover.reveal} step={cover.step} />
      ) : (
        cover && (
          <div data-testid="reveal-pending" className={styles.cover}>
            {hasError && "Image unavailable"}
          </div>
        )
      )}
    </div>
  );
}
