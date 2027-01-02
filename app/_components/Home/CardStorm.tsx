"use client";
// Lanes of trading cards drifting behind the homepage title. Tapping one picks it up to play with.
import { useEffect, useRef, useState } from "react";
import { cn } from "@/app/lib/utils";
import { StormCardViewer } from "./StormCardViewer";
import { STORM_CARDS } from "./storm-cards";
import styles from "./Home.module.css";

const LANE_COUNT = 6;
const CARDS_PER_LANE = 10;
const BASE_LOOP_SECONDS = 46;
const EXTRA_LOOP_SECONDS = 9;

// Each lane holds its cards twice, so the loop can start again without a visible jump.
const LANES = Array.from({ length: LANE_COUNT }, (_, lane) => {
  const cards = Array.from({ length: CARDS_PER_LANE }, (_, i) => ({
    index: (lane * CARDS_PER_LANE + i) % STORM_CARDS.length,
    position: i,
  }));
  return { seconds: BASE_LOOP_SECONDS + (lane % 3) * EXTRA_LOOP_SECONDS, cards: [...cards, ...cards] };
});

// `interactive` is false where the storm sits behind other controls, so tapping it opens nothing.
export function CardStorm({ interactive = true }: { interactive?: boolean } = {}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOnScreen, setIsOnScreen] = useState(true);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!rootRef.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setIsOnScreen(entry.isIntersecting));
    observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, []);

  function handleClick(event: React.MouseEvent) {
    const card = (event.target as HTMLElement).closest<HTMLElement>("[data-card]");
    if (card) setOpenIndex(Number(card.dataset.card));
  }

  return (
    <>
      {/* Decoration, so it stays out of the tab order and away from screen readers. */}
      <div
        ref={rootRef}
        aria-hidden="true"
        className={styles.storm}
        data-paused={!isOnScreen || openIndex !== null}
        onClick={interactive ? handleClick : undefined}
      >
        <div className={styles.lanes}>
          {LANES.map(({ seconds, cards }, lane) => (
            <div key={lane} className={styles.lane}>
              <div className={cn("storm-drift", styles.belt)} style={{ "--loop": `${seconds}s` } as React.CSSProperties}>
                {cards.map(({ index, position }, i) => (
                  <i
                    key={i}
                    data-card={index}
                    data-position={position}
                    className={styles.stormCard}
                    style={{ backgroundImage: `url(${STORM_CARDS[index].image})` }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className={styles.dusk} />
      </div>
      {interactive && openIndex !== null && <StormCardViewer card={STORM_CARDS[openIndex]} onClose={() => setOpenIndex(null)} />}
    </>
  );
}
