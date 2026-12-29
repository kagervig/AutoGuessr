"use client";
// One card from the homepage storm, held up close to drag, spin and throw.
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Dialog } from "@/app/components/ui/Dialog";
import { CardBody, toPose } from "../DailyPack/card-body";
import { attachDrag } from "../DailyPack/card-drag";
import { prefersCalmMotion, toSpring } from "../DailyPack/motion";
import { getGlare } from "../DailyPack/layout";
import { SteeringWheel } from "../DailyPack/SteeringWheel";
import type { StormCard } from "./storm-cards";
import styles from "./Home.module.css";

const LONGEST_FRAME_SECONDS = 0.032;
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
  const body = new CardBody({ scale: isCalm ? 1 : ENTRANCE_SCALE });
  body.isLarge = true;
  let frameId = 0;
  let lastFrameAt = 0;

  function getRoom() {
    return {
      x: Math.max(0, (window.innerWidth - element.offsetWidth) / 2),
      y: Math.max(0, (window.innerHeight - element.offsetHeight) / 2),
    };
  }

  function paint() {
    const { x, y, scale, rotateX, rotateY, rotateZ } = body.pose;
    element.style.transform =
      `translate3d(${x}px,${y}px,0) perspective(1300px) rotateZ(${rotateZ}deg) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${scale})`;
    element.dataset.side = body.isFaceDown ? "back" : "front";
    element.style.setProperty("--glare-x", `${getGlare(body).x}%`);
  }

  function advance(now: number) {
    body.step(Math.min(LONGEST_FRAME_SECONDS, (now - lastFrameAt) / 1000), getRoom(), isCalm);
    lastFrameAt = now;
    paint();
    frameId = body.isResting ? 0 : requestAnimationFrame(advance);
  }

  function wake() {
    if (frameId) return;
    lastFrameAt = performance.now();
    frameId = requestAnimationFrame(advance);
  }

  const detachDrag = attachDrag(element, body, {
    isCalm,
    canDrag: () => true,
    getHome: () => toPose(),
    getRoom,
    onMove: wake,
    onPickUp: () => {},
    onTap: () => {},
    onRelease: () => {
      body.moveTo({}, toSpring("home", isCalm));
      body.isThrown = true;
      wake();
    },
  });
  paint();
  body.moveTo({ scale: 1 }, toSpring("home", isCalm));
  wake();

  return () => {
    cancelAnimationFrame(frameId);
    detachDrag();
  };
}
