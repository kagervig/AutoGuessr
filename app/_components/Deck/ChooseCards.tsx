"use client";
// Choosing which cards to keep from a finished daily, by tapping them or dragging them into the pockets.
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PickRound, PickState } from "@/app/lib/player-cards";
import { GameMode } from "@/app/lib/constants";
import { getModeStyle } from "@/app/lib/mode-theme";
import { cn } from "@/app/lib/utils";
import { createFreeCard, type FreeCard } from "../DailyPack/free-card";
import { prefersCalmMotion, wait } from "../DailyPack/motion";
import { DeckCard } from "./DeckCard";
import { findPocket, getKeptPose, getPickLayout, getTableRoom, type PickLayout } from "./pick-layout";
import styles from "./Deck.module.css";

const DEAL_STAGGER_MS = 45;
const DEAL_TILT = 5;
const LONGEST_FAREWELL_MS = 1400;
const SAVE_ERROR = "Your cards didn't save. Try again.";
const VERSION_TAG = "New photo";
const STATUS_TAGS: Partial<Record<PickRound["status"], string>> = { owned: "In your deck", missed: "Missed" };

interface Props {
  state: PickState;
  /** Cars in the daily, for the number on each card. */
  cardCount: number;
}

export function ChooseCards({ state, cardCount }: Props) {
  const { sessionId, rounds, pickCount } = state;
  const router = useRouter();
  const tableRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef(new Map<number, FreeCard>());
  const [layout, setLayout] = useState<PickLayout | null>(null);
  /** The card in each pocket, as its place in `rounds`. */
  const [pockets, setPockets] = useState<(number | null)[]>(() => Array(pickCount).fill(null));
  const [lastPicked, setLastPicked] = useState<number | null>(null);
  const [phase, setPhase] = useState<"choosing" | "saving" | "leaving">("choosing");
  const [error, setError] = useState<string | null>(null);

  const chosen = pockets.filter((index) => index !== null);
  const missing = pickCount - chosen.length;

  function putInPocket(index: number, pocket: number) {
    setError(null);
    setPockets((current) => current.map((held, i) => (i === pocket ? index : held === index ? null : held)));
    setLastPicked(index);
  }

  function takeOut(index: number) {
    setPockets((current) => current.map((held) => (held === index ? null : held)));
    setLastPicked(null);
  }

  function toggle(index: number) {
    if (phase !== "choosing") return;
    if (pockets.includes(index)) return takeOut(index);
    const free = pockets.indexOf(null);
    putInPocket(index, free < 0 ? pickCount - 1 : free);
  }

  function handleDrop(index: number, spot: { x: number; y: number }) {
    const pocket = layout ? findPocket(layout, spot) : -1;
    if (pocket >= 0) putInPocket(index, pocket);
    else if (pockets.includes(index)) takeOut(index);
  }

  function getHome(index: number) {
    if (!layout) return {};
    const pocket = pockets.indexOf(index);
    return pocket < 0 ? layout.places[index] : layout.pockets[pocket];
  }

  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const measure = () => setLayout(getPickLayout(table.clientWidth, table.clientHeight, rounds.length, pickCount));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(table);
    return () => observer.disconnect();
  }, [rounds.length, pickCount]);

  const moveHome = useEffectEvent(() => {
    if (phase === "leaving") return;
    cardsRef.current.forEach((card, index) => card.moveTo({ ...getHome(index), rotateZ: 0 }, "home"));
  });
  useEffect(() => moveHome(), [layout, pockets]);

  async function handleSave() {
    setPhase("saving");
    setError(null);
    try {
      const res = await fetch("/api/daily-challenge/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, roundIndexes: chosen.map((index) => rounds[index].roundIndex) }),
      });
      if (!res.ok) throw new Error(`Saving cards failed with ${res.status}`);
    } catch {
      setError(SAVE_ERROR);
      setPhase("choosing");
      return;
    }
    setPhase("leaving");
    await Promise.race([sendOff(), wait(LONGEST_FAREWELL_MS)]);
    router.replace("/deck?arrived=1");
  }

  async function sendOff() {
    if (!layout) return;
    const farewells = [...cardsRef.current].map(([index, card]) => {
      const place = chosen.indexOf(index);
      if (place < 0) return card.moveTo({ y: layout.offscreenY + layout.cardHeight }, "shuffleOut");
      return card.moveTo(getKeptPose(place, chosen.length, window.innerWidth, layout.cardWidth), "home");
    });
    await Promise.all(farewells);
  }

  function getPrompt() {
    const picked = lastPicked === null ? null : rounds[lastPicked];
    if (picked && !picked.isNewCar) return `Another photo of your ${picked.vehicle.make} ${picked.vehicle.model}.`;
    if (picked?.set) {
      const { name, owned, total } = picked.set;
      const newCars = chosen.map((index) => rounds[index]).filter((round) => round.isNewCar && round.set?.name === name);
      const added = new Set(newCars.map((round) => round.carId)).size;
      return `${picked.vehicle.make} ${picked.vehicle.model} takes ${name} to ${owned + added} of ${total}.`;
    }
    return pickCount > 1 ? "Tap two cards, or drag them into the pockets." : "Tap it, or drag it into the pocket.";
  }

  function getButtonLabel() {
    if (phase !== "choosing") return "Saving";
    if (missing > 0) return `Choose ${missing}${chosen.length ? " more" : ""}`;
    return pickCount > 1 ? "Put both in my deck" : "Put it in my deck";
  }

  return (
    <main className={styles.choosing} style={getModeStyle(GameMode.Daily)} data-leaving={phase === "leaving"}>
      <header className={styles.chooseHeader}>
        <h1>{pickCount > 1 ? "Keep two" : "Keep one"}</h1>
        <p role="status">{getPrompt()}</p>
      </header>
      <div ref={tableRef} className={styles.table} style={layout ? toCardWidth(layout.cardWidth) : undefined}>
        {layout?.pockets.map(({ x, y }, i) => (
          <div key={i} className={styles.dropPocket} style={{ transform: `translate(${x}px, ${y}px)` }}>
            {pickCount > 1 ? `Pocket ${i + 1}` : "Pocket"}
          </div>
        ))}
        {layout && rounds.map((round, index) => (
          <PickableCard
            key={round.roundIndex}
            round={round}
            cardCount={cardCount}
            isChosen={pockets.includes(index)}
            isLocked={phase !== "choosing"}
            dealDelayMs={index * DEAL_STAGGER_MS}
            start={{ y: layout.offscreenY, rotateZ: (index - rounds.length / 2) * DEAL_TILT }}
            getHome={() => getHome(index)}
            onReady={(card) => {
              cardsRef.current.set(index, card);
              return () => cardsRef.current.delete(index);
            }}
            onToggle={() => toggle(index)}
            onDrop={(spot) => handleDrop(index, spot)}
          />
        ))}
      </div>
      <footer className={styles.chooseFooter}>
        <p role="alert">{error}</p>
        <button type="button" disabled={missing > 0 || phase !== "choosing"} onClick={handleSave} className={styles.start}>
          {getButtonLabel()}
        </button>
      </footer>
    </main>
  );
}

function toCardWidth(width: number) {
  return { "--card-width": `${width}px` } as React.CSSProperties;
}

interface PickableCardProps {
  round: PickRound;
  cardCount: number;
  isChosen: boolean;
  isLocked: boolean;
  dealDelayMs: number;
  start: { y: number; rotateZ: number };
  getHome: () => { x?: number; y?: number };
  onReady: (card: FreeCard) => () => void;
  onToggle: () => void;
  onDrop: (spot: { x: number; y: number }) => void;
}

function PickableCard({
  round, cardCount, isChosen, isLocked, dealDelayMs, start, getHome, onReady, onToggle, onDrop,
}: PickableCardProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isHeld, setIsHeld] = useState(false);
  const { vehicle, roundIndex, status } = round;
  const isOffered = status === "offered";
  const tag = isOffered && !round.isNewCar ? VERSION_TAG : STATUS_TAGS[status];

  const handlers = useEffectEvent(() => ({ start, isOffered, isLocked, getHome, onReady, onToggle, onDrop, dealDelayMs }));

  useLayoutEffect(() => {
    const element = buttonRef.current;
    if (!element) return;
    const first = handlers();
    const isCalm = prefersCalmMotion();
    const card = createFreeCard(element, {
      isCalm,
      start: first.start,
      canDrag: () => handlers().isOffered && !handlers().isLocked,
      getHome: () => handlers().getHome(),
      getRoom: () => getTableRoom(window.innerWidth, window.innerHeight),
      onPickUp: () => setIsHeld(true),
      onDrop: (spot) => {
        setIsHeld(false);
        handlers().onDrop(spot);
      },
      onTap: () => handlers().onToggle(),
    });
    let forget = () => {};
    const deal = setTimeout(() => {
      forget = first.onReady(card);
      card.moveTo({ ...handlers().getHome(), rotateZ: 0 }, "home");
    }, isCalm ? 0 : first.dealDelayMs);
    return () => {
      clearTimeout(deal);
      forget();
      card.dispose();
    };
  }, []);

  // A mouse or finger reaches the card through its drag handler. This is for the keyboard and screen readers.
  function handleClick(event: React.MouseEvent) {
    if (event.detail === 0 && isOffered) onToggle();
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-disabled={!isOffered}
      aria-pressed={isOffered ? isChosen : undefined}
      aria-label={`${vehicle.make} ${vehicle.model}, ${vehicle.year}${tag ? `. ${tag}` : ""}`}
      onClick={handleClick}
      className={cn(styles.pickable, isHeld && styles.held, isChosen && styles.chosen)}
      data-status={status}
    >
      <DeckCard
        card={round}
        cardNumber={roundIndex + 1}
        cardCount={cardCount}
        isPlain={status === "missed"}
      />
      {tag && <span className={styles.tag}>{tag}</span>}
    </button>
  );
}
