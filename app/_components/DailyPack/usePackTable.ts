"use client";
// How the pack of cards behaves on the table: layout, dealing, turning cards over and showing each result.
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { loadCardEngine } from "./card-engine";
import { Deck, waitFor } from "./deck";
import { drawCard } from "./draw-card";
import { getTableLayout, setLayoutVariables } from "./layout";
import { playKeyframes, prefersCalmMotion, toMs, wait } from "./motion";
import { pickOpening } from "./openings";
import type { PackCardReveal } from "./PackCard";

const MISS_PAUSE_MS = 420;
const DRAW_LIMIT_MS = 1500;
const FILL_EASING = "cubic-bezier(.3,.1,.2,1)";

export const CONTROL_BUTTON_CLASS =
  "flex-1 min-h-[50px] rounded-[10px] bg-primary-strong px-4 text-[17px] font-extrabold text-white active:translate-y-0.5";

interface Params {
  cardCount: number;
  /** Cards already answered, when coming back to a pack part-way through. */
  answeredCount?: number;
  currentIndex: number;
  setName?: string;
}

export function usePackTable({ cardCount, answeredCount = 0, currentIndex, setName }: Params) {
  const [deck] = useState(() => new Deck(cardCount, answeredCount, prefersCalmMotion()));
  const [opening] = useState(pickOpening);
  const [phase, setPhase] = useState<"sealed" | "dealing" | "playing">(answeredCount > 0 ? "playing" : "sealed");
  const [isAutoOpening, setIsAutoOpening] = useState(false);
  const [settledPhotos, setSettledPhotos] = useState<ReadonlySet<number>>(new Set());

  // Each of these names the round it applies to, so moving to the next round clears them all.
  const [visibleRound, setVisibleRound] = useState<number | null>(null);
  const [zoomedRound, setZoomedRound] = useState<number | null>(null);
  const [burstRound, setBurstRound] = useState<number | null>(null);
  const [finishedRound, setFinishedRound] = useState<number | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const finishedFaceRef = useRef<HTMLDivElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);

  const isPhotoVisible = visibleRound === currentIndex;
  const isZoomed = zoomedRound === currentIndex;
  const canContinue = finishedRound === currentIndex;
  const isPhotoSettled = settledPhotos.has(currentIndex);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage) return;

    function applyLayout() {
      if (!root || !stage?.clientWidth) return;
      deck.setLayout(getTableLayout(stage.clientWidth, stage.clientHeight, cardCount));
      setLayoutVariables(root, deck.layout);
    }
    setLayoutVariables(root, deck.layout);
    applyLayout();
    const observer = new ResizeObserver(applyLayout);
    observer.observe(stage);
    return () => {
      observer.disconnect();
      deck.dispose();
    };
  }, [deck, cardCount]);

  useEffect(() => {
    loadCardEngine().catch(reportDrawingError);
  }, []);

  useEffect(() => {
    if (phase !== "dealing") return;
    let isLive = true;
    async function deal() {
      await deck.fan();
      if (!isLive) return;
      await waitFor("fanStays", deck.isCalm);
      if (!isLive) return;
      await deck.gather();
      if (isLive) setPhase("playing");
    }
    deal();
    return () => { isLive = false; };
  }, [deck, phase]);

  useEffect(() => {
    if (phase !== "playing" || !isPhotoSettled) return;
    let isLive = true;
    deck.flipFront().then(() => { if (isLive) setVisibleRound(currentIndex); });
    return () => { isLive = false; };
  }, [deck, phase, currentIndex, isPhotoSettled]);

  function toggleInspect() {
    setZoomedRound(isZoomed ? null : currentIndex);
    deck.setZoomed(!isZoomed);
  }

  function handlePhotoSettled(index: number) {
    setSettledPhotos((settled) => (settled.has(index) ? settled : new Set(settled).add(index)));
  }

  async function tuckFront() {
    setFinishedRound(null);
    setZoomedRound(null);
    await deck.tuckFront();
  }

  return {
    deck, opening, phase, isAutoOpening, isPhotoVisible, isPhotoSettled, isZoomed, canContinue, burstRound,
    rootRef, stageRef, finishedFaceRef, continueRef,
    openPack: () => setIsAutoOpening(true),
    handleOpened: () => setPhase("dealing"),
    toggleInspect, handlePhotoSettled, tuckFront,
    currentIndex, cardCount, setName, setZoomedRound, setBurstRound, setFinishedRound,
  };
}

type PackTable = ReturnType<typeof usePackTable>;

/** Fills in the card for a right answer, or shakes it for a wrong one, then allows moving on. */
export function usePackResult(table: PackTable, reveal: PackCardReveal | null) {
  const {
    deck, currentIndex, cardCount, setName, finishedFaceRef, setZoomedRound, setBurstRound, setFinishedRound,
  } = table;

  // Runs before the browser paints, so the finished card is never seen before it fills in.
  useLayoutEffect(() => {
    if (!reveal) return;
    let isLive = true;
    async function showResult(isCorrect: boolean) {
      if (isCorrect) await showFinishedCard(() => isLive);
      else await showMiss();
      if (isLive) setFinishedRound(currentIndex);
    }
    async function showMiss() {
      setZoomedRound(null);
      deck.setZoomed(false);
      deck.shakeFront();
      await wait(MISS_PAUSE_MS);
    }
    async function showFinishedCard(isStillLive: () => boolean) {
      setBurstRound(currentIndex);
      const face = finishedFaceRef.current;
      if (face) {
        face.style.visibility = "hidden";
        await showDesign(face);
        face.style.visibility = "";
        if (!isStillLive()) return;
        await playFill(face, deck.isCalm);
      }
      if (!isStillLive()) return;
      await waitFor("beat", deck.isCalm);
      if (!isStillLive()) return;
      setBurstRound(null);
      setZoomedRound(currentIndex);
      deck.presentFront();
    }
    // Without a design, or when one takes too long, the plain finished card stays.
    async function showDesign(face: HTMLElement) {
      const host = face.querySelector<HTMLElement>("[data-design]");
      const photo = face.querySelector("img");
      if (!host || !photo || !reveal?.vehicle) return;
      const drawing = drawCard(host, { vehicle: reveal.vehicle, photo, cardNumber: currentIndex + 1, cardCount, setName })
        .catch(reportDrawingError);
      const card = await Promise.race([drawing, wait(DRAW_LIMIT_MS)]);
      if (!card) return;
      face.dataset.drawn = "";
      deck.lightCard(currentIndex, ({ x, y, strength }) => card.target(x / 100 - 0.5, y / 100 - 0.5, strength));
    }
    showResult(reveal.correct);
    return () => { isLive = false; };
  }, [deck, reveal, currentIndex, cardCount, setName, finishedFaceRef, setZoomedRound, setBurstRound, setFinishedRound]);
}

/** Puts keyboard players on the Next button once it appears. */
export function useContinueFocus({ canContinue, continueRef }: PackTable, isBlocked: boolean) {
  useEffect(() => {
    if (canContinue && !isBlocked) continueRef.current?.focus({ preventScroll: true });
  }, [canContinue, isBlocked, continueRef]);
}

/** A tap on the front card lifts it for a closer look, while it can still be answered. */
export function useFrontTap({ deck, toggleInspect }: PackTable, canInspect: boolean) {
  const handleTap = useEffectEvent(() => {
    if (canInspect) toggleInspect();
  });
  useEffect(() => deck.onFrontTap(() => handleTap()), [deck]);
}

function reportDrawingError(error: unknown) {
  console.warn("[DailyPack] Couldn't draw a finished card, so the plain one is used.", error);
}

function playFill(face: HTMLElement, isCalm: boolean): Promise<void> {
  const frames = isCalm
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ clipPath: "circle(0% at 50% 36%)" }, { clipPath: "circle(92% at 50% 36%)" }];
  return playKeyframes(face, frames, { ms: toMs("fill", isCalm), easing: FILL_EASING });
}
