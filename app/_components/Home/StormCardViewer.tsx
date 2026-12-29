"use client";
// One card from the homepage storm, held up close to drag, spin and throw.
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Dialog } from "@/app/components/ui/Dialog";
import { createFreeCard } from "../DailyPack/free-card";
import { getScreenRoom } from "../DailyPack/layout";
import { prefersCalmMotion } from "../DailyPack/motion";
import { SteeringWheel } from "../DailyPack/SteeringWheel";
import type { StormCard } from "./storm-cards";
import styles from "./Home.module.css";

const ENTRANCE_SCALE = 0.5;

interface Props {
  card: StormCard;
  onClose: () => void;
}

export function StormCardViewer({ card, onClose }: Props) {
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cardRef.current) return holdCard(cardRef.current);
  }, []);

  return createPortal(
    <Dialog labelledBy={titleId} onEscape={onClose} overlayClassName="z-[80] bg-black/85" className={styles.viewer}>
      <div ref={cardRef} className={styles.heldCard}>
        <div className={styles.heldFront} style={{ backgroundImage: `url(${card.image})` }} />
        <div className={styles.heldBack}><SteeringWheel /></div>
      </div>
      <h2 id={titleId} className={styles.viewerTitle}>{card.name}</h2>
      <button type="button" aria-label="Close" onClick={onClose} className={styles.close}><X /></button>
    </Dialog>,
    document.body,
  );
}

function holdCard(element: HTMLElement): () => void {
  const isCalm = prefersCalmMotion();
  const card = createFreeCard(element, {
    isCalm,
    isLarge: true,
    start: { scale: isCalm ? 1 : ENTRANCE_SCALE },
    getRoom: () => getScreenRoom(element),
  });
  card.moveTo({ scale: 1 }, "home");
  return card.dispose;
}
