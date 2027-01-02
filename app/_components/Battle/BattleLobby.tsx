"use client";
// Before a match: carrying on with an unfinished one, choosing a mode, then choosing five cards.
import { useState } from "react";
import Link from "next/link";
import { Navbar } from "@/app/components/layout/Navbar";
import type { BattleLobby as Lobby } from "@/app/lib/battle";
import { BATTLE_MODES, type BattleMode, HAND_SIZE, WINS_NEEDED } from "@/app/lib/battle-rules";
import { MODE_TEXT } from "./battle-text";
import { PickHand } from "./PickHand";
import styles from "./Battle.module.css";

interface Props extends Lobby {
  hasStarterPack: boolean;
  /** Set when the player has come from a match to play another like it. */
  lastMatch: { mode: BattleMode; carIds: string[] } | null;
}

export function BattleLobby({ cars, unfinished, hasStarterPack, lastMatch }: Props) {
  const [mode, setMode] = useState<BattleMode | null>(lastMatch?.mode ?? null);
  const isLocked = cars.length < HAND_SIZE;

  return (
    <div className={styles.page}>
      <Navbar />
      {mode && !isLocked ? (
        <PickHand cars={cars} mode={mode} initialCarIds={lastMatch?.carIds ?? []} onChangeMode={() => setMode(null)} />
      ) : (
        <main className={styles.lobby}>
          <h1>Card battle</h1>
          <p>Play five cards from your deck. Choose a stat, then call yours higher or lower than the rival&apos;s.</p>
          {unfinished && (
            <section className={styles.unfinished}>
              <p>
                <b>You have an unfinished match.</b> {MODE_TEXT[unfinished.mode].name}, {unfinished.roundsPlayed} of {HAND_SIZE} rounds
                played. Starting another one counts it as a loss.
              </p>
              <Link href={`/battle/${unfinished.id}`} className={styles.start}>Carry on</Link>
            </section>
          )}
          {isLocked ? <Locked carCount={cars.length} hasStarterPack={hasStarterPack} /> : <ModeChoice onChoose={setMode} />}
          <ul className={styles.rules}>
            <li><b>Win {WINS_NEEDED} of {HAND_SIZE} rounds</b> to win the match. You keep your cards even if you lose.</li>
            <li><b>Each stat works once a match,</b> so bring cards that are good at different things.</li>
            <li><b>Rivals are similar to your cars.</b> A supercar meets supercars.</li>
          </ul>
        </main>
      )}
    </div>
  );
}

function ModeChoice({ onChoose }: { onChoose: (mode: BattleMode) => void }) {
  return (
    <div className={styles.modes}>
      {BATTLE_MODES.map((mode) => (
        <button key={mode} type="button" data-mode={mode} onClick={() => onChoose(mode)}>
          <b>{MODE_TEXT[mode].name}</b>
          <span>{MODE_TEXT[mode].description}</span>
        </button>
      ))}
    </div>
  );
}

function Locked({ carCount, hasStarterPack }: { carCount: number; hasStarterPack: boolean }) {
  return (
    <section className={styles.unfinished}>
      <p>
        <b>You need {HAND_SIZE} different cars to play.</b> You have {carCount}.{" "}
        {hasStarterPack ? "Your starter pack has enough to begin." : "Finish the daily and keep two cards to get a starter pack."}
      </p>
      <Link href={hasStarterPack ? "/deck/starter" : "/"} className={styles.start}>
        {hasStarterPack ? "Open it" : "Go to the daily"}
      </Link>
    </section>
  );
}
