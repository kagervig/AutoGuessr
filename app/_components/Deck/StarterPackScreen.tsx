"use client";
// Opens the starter pack, deals its cards face up, and puts them in the deck. A guest is then asked to sign in.
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useIsHydrated } from "@/app/_hooks/useIsHydrated";
import { GameMode } from "@/app/lib/constants";
import { getModeStyle } from "@/app/lib/mode-theme";
import { getFoilStyle } from "@/app/lib/pack-colors";
import type { EarnedCard } from "@/app/lib/player-cards";
import type { StarterPack } from "@/app/lib/starter-pack";
import { cn } from "@/app/lib/utils";
import { FACE_DOWN, FACE_UP, type Pose } from "../DailyPack/card-body";
import { Deck } from "../DailyPack/deck";
import { createFreeCard } from "../DailyPack/free-card";
import { getTableLayout, setLayoutVariables } from "../DailyPack/layout";
import { prefersCalmMotion } from "../DailyPack/motion";
import { OPENING_HINTS, pickOpening, type OpeningName } from "../DailyPack/openings";
import { SealedPack } from "../DailyPack/SealedPack";
import { SteeringWheel } from "../DailyPack/SteeringWheel";
import packStyles from "../DailyPack/DailyPack.module.css";
import { SignInLink } from "../Profile/SignInLink";
import { DeckCard } from "./DeckCard";
import { getDesign } from "./designs";
import { getDealLayout, getTableRoom } from "./pick-layout";
import styles from "./Deck.module.css";

const DEAL_STAGGER_MS = 90;
const SAVE_ERROR = "Your cards didn't save. Try again.";

interface Props {
  pack: StarterPack;
  /** The player is a guest who could sign in to keep their cards. */
  canSave: boolean;
}

export function StarterPackScreen({ pack, canSave }: Props) {
  const { grantId, cards } = pack;
  const router = useRouter();
  // How the pack opens is random, so only the browser can choose it.
  const isHydrated = useIsHydrated();
  const mainRef = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<"sealed" | "dealt" | "saving" | "saved">("sealed");
  const [opening] = useState(pickOpening);
  const [isAutoOpening, setIsAutoOpening] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [deckCount, setDeckCount] = useState(0);

  // Drawn while the pack is still closed, so the cards are ready when they turn over.
  useEffect(() => {
    cards.forEach((card, i) => {
      if (card.imageUrl) getDesign({ ...card, cardNumber: i + 1, cardCount: cards.length });
    });
  }, [cards]);

  useEffect(() => {
    if (phase === "dealt") mainRef.current?.focus({ preventScroll: true });
  }, [phase]);

  async function handleSave() {
    setPhase("saving");
    setHasError(false);
    try {
      const res = await fetch(`/api/cards/grants/${grantId}`, { method: "POST" });
      if (!res.ok) throw new Error(`Saving the starter pack failed with ${res.status}`);
      const saved: { deckCount: number } = await res.json();
      if (!canSave) return router.replace("/deck");
      setDeckCount(saved.deckCount);
      setPhase("saved");
    } catch {
      setHasError(true);
      setPhase("dealt");
    }
  }

  return (
    <main className={cn(styles.choosing, styles.starter)} style={{ ...getModeStyle(GameMode.Daily), ...getFoilStyle("gold") }}>
      <header className={styles.chooseHeader} role="status">
        <h1>{phase === "saved" ? "Keep your cards" : "Your starter pack"}</h1>
        <p>{isHydrated && getPrompt(phase, opening, cards.length, deckCount)}</p>
      </header>
      {phase === "sealed" && isHydrated && (
        <SealedTable
          cardCount={cards.length}
          opening={opening}
          isAutoOpening={isAutoOpening}
          onOpened={() => setPhase("dealt")}
        />
      )}
      {phase !== "sealed" && <DealtTable cards={cards} />}
      <footer className={styles.chooseFooter}>
        <p role="alert">{hasError && SAVE_ERROR}</p>
        {phase === "sealed" && (
          <button type="button" disabled={isAutoOpening} onClick={() => setIsAutoOpening(true)} className={styles.quietLink}>
            Open it for me
          </button>
        )}
        {(phase === "dealt" || phase === "saving") && (
          <button ref={mainRef} type="button" disabled={phase === "saving"} onClick={handleSave} className={styles.start}>
            {phase === "saving" ? "Saving" : "Put them in my deck"}
          </button>
        )}
        {phase === "saved" && (
          <div className={styles.signIn}>
            <SignInLink returnTo="/deck" />
            <Link href="/deck" className={styles.quietLink}>Not now</Link>
          </div>
        )}
      </footer>
    </main>
  );
}

function getPrompt(phase: string, opening: OpeningName, cardCount: number, deckCount: number): string {
  if (phase === "sealed") return OPENING_HINTS[opening];
  if (phase === "saved") return `Sign in to keep your ${deckCount} cards. Until then, they only live in this browser.`;
  return `${cardCount} cars to begin your deck.`;
}

interface SealedTableProps {
  cardCount: number;
  opening: OpeningName;
  isAutoOpening: boolean;
  onOpened: () => void;
}

function SealedTable({ cardCount, opening, isAutoOpening, onOpened }: SealedTableProps) {
  const tableRef = useRef<HTMLDivElement>(null);
  const [deck] = useState(() => new Deck(cardCount, 0, prefersCalmMotion()));

  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const applyLayout = () => {
      deck.setLayout(getTableLayout(table.clientWidth, table.clientHeight, cardCount));
      setLayoutVariables(table, deck.layout);
    };
    applyLayout();
    const observer = new ResizeObserver(applyLayout);
    observer.observe(table);
    return () => {
      observer.disconnect();
      deck.dispose();
    };
  }, [deck, cardCount]);

  return (
    <div ref={tableRef} className={styles.table}>
      <SealedPack
        deck={deck}
        opening={opening}
        name="Starter pack"
        cardCount={cardCount}
        isAutoOpening={isAutoOpening}
        onOpened={onOpened}
      />
      {Array.from({ length: cardCount }, (_, i) => (
        <SealedCard key={i} attach={(element) => deck.attach(i, element)} />
      ))}
    </div>
  );
}

function SealedCard({ attach }: { attach: (element: HTMLElement) => () => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const attachCard = useEffectEvent(attach);
  useLayoutEffect(() => {
    if (cardRef.current) return attachCard(cardRef.current);
  }, []);
  return (
    <div ref={cardRef} className={packStyles.card} aria-hidden="true">
      <CardBackFace />
    </div>
  );
}

function CardBackFace() {
  return (
    <div className={packStyles.back} aria-hidden="true">
      <SteeringWheel />
    </div>
  );
}

function DealtTable({ cards }: { cards: EarnedCard[] }) {
  const tableRef = useRef<HTMLUListElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const measure = () => setSize({ width: table.clientWidth, height: table.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  const layout = size && getDealLayout(size.width, size.height, cards.length);
  const wrapper = size && getTableLayout(size.width, size.height, cards.length).wrapper;
  return (
    <ul
      ref={tableRef}
      aria-label="Cards in your starter pack"
      className={styles.table}
      style={layout ? ({ "--card-width": `${layout.cardWidth}px` } as React.CSSProperties) : undefined}
    >
      {layout && wrapper && cards.map((card, i) => (
        <DealtCard
          key={i}
          card={card}
          cardNumber={i + 1}
          cardCount={cards.length}
          start={{ y: wrapper.y, scale: wrapper.width / layout.cardWidth }}
          home={layout.places[i]}
        />
      ))}
    </ul>
  );
}

interface DealtCardProps {
  card: EarnedCard;
  cardNumber: number;
  cardCount: number;
  /** Where the pack left the card, face down. */
  start: Partial<Pose>;
  home: { x: number; y: number };
}

function DealtCard({ card, cardNumber, cardCount, start, home }: DealtCardProps) {
  const cardRef = useRef<HTMLLIElement>(null);
  const moveHomeRef = useRef<(() => void) | null>(null);
  const getPoses = useEffectEvent(() => ({ start: { ...start, rotateY: FACE_DOWN }, home: { ...home, scale: 1, rotateY: FACE_UP } }));

  useLayoutEffect(() => {
    const element = cardRef.current;
    if (!element) return;
    const isCalm = prefersCalmMotion();
    const freeCard = createFreeCard(element, {
      isCalm,
      start: getPoses().start,
      canDrag: () => false,
      getHome: () => getPoses().home,
      getRoom: () => getTableRoom(window.innerWidth, window.innerHeight),
    });
    const deal = setTimeout(() => {
      moveHomeRef.current = () => void freeCard.moveTo(getPoses().home, "flip");
      moveHomeRef.current();
    }, isCalm ? 0 : cardNumber * DEAL_STAGGER_MS);
    return () => {
      clearTimeout(deal);
      moveHomeRef.current = null;
      freeCard.dispose();
    };
  }, [cardNumber]);

  useEffect(() => moveHomeRef.current?.(), [home.x, home.y]);

  const { make, model, year } = card.vehicle;
  return (
    <li ref={cardRef} className={packStyles.card} style={{ zIndex: cardCount - cardNumber }}>
      <CardBackFace />
      <div className={packStyles.front} role="img" aria-label={`${make} ${model}, ${year}`}>
        <DeckCard card={card} cardNumber={cardNumber} cardCount={cardCount} />
      </div>
    </li>
  );
}
