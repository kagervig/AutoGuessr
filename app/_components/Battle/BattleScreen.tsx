"use client";
// A match: five rounds of choosing a card, a stat and a call. The server settles each round and is asked for nothing else.
import { useEffect, useRef, useState } from "react";
import { Navbar } from "@/app/components/layout/Navbar";
import { reloadProfile } from "@/app/_hooks/useProfile";
import type { BattleState, PlayedRound } from "@/app/lib/battle-match";
import { type BattleCall, HAND_SIZE } from "@/app/lib/battle-rules";
import { type BattleStatKey, formatStat } from "@/app/lib/battle-stats";
import { preloadRoundImage } from "@/app/lib/round-image";
import { releaseDesigns } from "../Deck/designs";
import { BattleResult } from "./BattleResult";
import { RESULT_TEXT } from "./battle-text";
import { MatchBar } from "./MatchBar";
import { RoundPlay } from "./RoundPlay";
import { RoundReveal } from "./RoundReveal";
import styles from "./Battle.module.css";

/** The five cards of each side. */
const MAX_DESIGNS = 2 * HAND_SIZE;
const PLAY_ERROR = "That didn't go through. Try again.";

export function BattleScreen({ battle: initialBattle }: { battle: BattleState }) {
  const [battle, setBattle] = useState(initialBattle);
  /** The round whose result is on show. */
  const [shown, setShown] = useState<PlayedRound | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [hasError, setHasError] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const { rounds, isOver, rivalPhotoUrl } = battle;
  const roundNumber = Math.min(HAND_SIZE, rounds.length + (shown ? 0 : 1));

  // Choosing five cards can leave many more designs drawn than a match needs.
  useEffect(() => releaseDesigns(MAX_DESIGNS), []);

  // The next rival's photo loads while the player looks at this result.
  useEffect(() => {
    if (shown && rivalPhotoUrl) preloadRoundImage(rivalPhotoUrl);
  }, [shown, rivalPhotoUrl]);

  async function handleCall(carId: string, stat: BattleStatKey, call: BattleCall) {
    const sequence = rounds.length;
    setIsSending(true);
    setHasError(false);
    try {
      const res = await fetch(`/api/battle/${battle.id}/play`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sequence, carId, stat, call }),
      });
      // 409 means the round was played another way, such as in a second tab. Its real result is shown instead.
      if (!res.ok && res.status !== 409) throw new Error(`Playing a round failed with ${res.status}`);
      const body = await res.json();
      const settled: BattleState = res.ok ? body : body.battle;
      setBattle(settled);
      setShown(settled.rounds[sequence] ?? null);
      // The last round gives the XP, so the level in the menu and the bar moves too.
      if (settled.isOver) reloadProfile();
      window.scrollTo(0, 0);
    } catch {
      setHasError(true);
    } finally {
      setIsSending(false);
    }
  }

  function handleNext() {
    setShown(null);
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }

  const isFinished = isOver && !shown;
  return (
    <div className={styles.matchPage} data-motion="always">
      <Navbar note={isFinished ? undefined : "Your match is saved. Carry on any time."} />
      <MatchBar rounds={rounds} current={isOver || shown ? null : rounds.length} isFinished={isFinished} />
      <p role="status" className="sr-only">{shown ? describeResult(shown) : isFinished ? "" : `Round ${roundNumber} of ${HAND_SIZE}`}</p>
      <main ref={mainRef} tabIndex={-1} className={styles.match}>
        {isFinished ? (
          <BattleResult battle={battle} />
        ) : shown ? (
          <RoundReveal
            key={shown.sequence}
            round={shown}
            hand={battle.hand}
            isLast={isOver}
            onNext={handleNext}
          />
        ) : (
          <RoundPlay key={rounds.length} battle={battle} isSending={isSending} error={hasError ? PLAY_ERROR : null} onCall={handleCall} />
        )}
      </main>
    </div>
  );
}

function describeResult({ result, stat, rival }: PlayedRound): string {
  const { make, model, year } = rival.card.vehicle;
  return `${RESULT_TEXT[result].verdict}. The rival was the ${year} ${make} ${model}: ${formatStat(stat, rival.value)}.`;
}
