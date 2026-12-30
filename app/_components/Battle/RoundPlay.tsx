"use client";
// The round to be played: the rival, the player's card and its stats, the call, and the cards left in the hand.
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { BattleState, HandCard } from "@/app/lib/battle-match";
import { BATTLE_CALLS, type BattleCall } from "@/app/lib/battle-rules";
import { BATTLE_STATS, type BattleStatKey, formatStat, STAT_TEXT } from "@/app/lib/battle-stats";
import { ROUND_IMAGE_SIZES, roundImageLoader } from "@/app/lib/round-image";
import { PHOTO_SIZES } from "../Deck/designs";
import { RESULT_TEXT } from "./battle-text";
import styles from "./Battle.module.css";

const CALL_NAMES: Record<BattleCall, string> = { higher: "Higher", lower: "Lower" };

interface Props {
  battle: BattleState;
  isSending: boolean;
  error: string | null;
  onCall: (carId: string, stat: BattleStatKey, call: BattleCall) => void;
}

export function RoundPlay({ battle, isSending, error, onCall }: Props) {
  const { hand, rounds, mode, rivalPhotoUrl } = battle;
  const [card, setCard] = useState(() => hand.find(({ carId }) => !rounds.some((round) => round.carId === carId)) ?? hand[0]);
  const [stat, setStat] = useState<BattleStatKey | null>(null);
  const usedStats = rounds.map((round) => round.stat);

  function handleSwap(next: HandCard) {
    setCard(next);
    if (stat && !isPlayable(next, stat, usedStats)) setStat(null);
  }

  return (
    <>
      <section aria-label="The rival" className={styles.rival} data-mode={mode}>
        {mode === "easy" ? (
          <>
            {rivalPhotoUrl && (
              <Image loader={roundImageLoader} src={rivalPhotoUrl} alt="The rival car" fill loading="eager" sizes={ROUND_IMAGE_SIZES} draggable={false} />
            )}
            <p>Your rival. What is it?</p>
          </>
        ) : (
          <p>Your rival is face down</p>
        )}
      </section>
      <MyCard card={card} stat={stat} usedStats={usedStats} isDisabled={isSending} onChoose={setStat} />
      <section aria-label="Your call" className={styles.act}>
        <p role="alert">{error}</p>
        {stat ? (
          <>
            <p className={styles.ask}>{STAT_TEXT[stat].name}: {formatStat(stat, card.stats[stat])}. Is yours higher or lower?</p>
            <div className={styles.calls}>
              {BATTLE_CALLS.map((call) => (
                <button key={call} type="button" data-call={call} disabled={isSending} onClick={() => onCall(card.carId, stat, call)}>
                  <b>{CALL_NAMES[call]}</b> {STAT_TEXT[stat][call]}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className={styles.ask}>Choose a stat on your card</p>
        )}
      </section>
      <section aria-label="Your hand" className={styles.hand}>
        <p>{mode === "easy" ? "Swap cards if another suits this rival better" : "Swap to any card you haven't played"}</p>
        <ul>
          {hand.map((option) => {
            const result = rounds.find((round) => round.carId === option.carId)?.result;
            const { make, model } = option.card.vehicle;
            return (
              <li key={option.carId}>
                <button
                  type="button"
                  aria-label={`${make} ${model}${result ? `, ${RESULT_TEXT[result].short}` : ""}`}
                  aria-pressed={option.carId === card.carId}
                  disabled={isSending || result !== undefined}
                  onClick={() => handleSwap(option)}
                >
                  <Photo url={option.card.imageUrl} />
                  <span>{model}</span>
                  {result && <em>{RESULT_TEXT[result].short}</em>}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function isPlayable({ stats }: HandCard, stat: BattleStatKey, usedStats: BattleStatKey[]): boolean {
  return !usedStats.includes(stat) && !isElectricEngine(stat, stats[stat]);
}

function isElectricEngine(stat: BattleStatKey, value: number): boolean {
  return stat === "engineCc" && value === 0;
}

interface MyCardProps {
  card: HandCard;
  stat: BattleStatKey | null;
  usedStats: BattleStatKey[];
  isDisabled: boolean;
  onChoose: (stat: BattleStatKey) => void;
}

function MyCard({ card, stat, usedStats, isDisabled, onChoose }: MyCardProps) {
  const chosenRef = useRef<HTMLButtonElement>(null);
  const { make, model, year } = card.card.vehicle;

  // The call grows out of the bottom of a phone's screen, so the stat it is about moves clear of it.
  useEffect(() => {
    if (stat) chosenRef.current?.scrollIntoView({ block: "nearest" });
  }, [stat]);

  return (
    <section aria-label={`Your card: ${make} ${model}, ${year}`} className={styles.mine}>
      <header style={{ "--letters": model.length } as React.CSSProperties}>
        <Photo url={card.card.imageUrl} />
        <p><span>{make}</span> <span>{year}</span></p>
        <h2>{model}</h2>
      </header>
      <ul>
        {BATTLE_STATS.map((key, i) => {
          const value = card.stats[key];
          const isUsed = usedStats.includes(key);
          return (
            <li key={key}>
              <button
                ref={key === stat ? chosenRef : undefined}
                type="button"
                aria-pressed={key === stat}
                disabled={isDisabled || !isPlayable(card, key, usedStats)}
                data-used={isUsed}
                onClick={() => onChoose(key)}
              >
                <span>{STAT_TEXT[key].name}{isUsed && <small> Used</small>}</span>
                <b>{formatStat(key, value)}</b>
                {card.ranks && <RankMarker rank={card.ranks[i]} />}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function RankMarker({ rank }: { rank: number }) {
  const percent = Math.round(rank * 100);
  return (
    <>
      <span className="sr-only">, higher than {percent}% of cars</span>
      <i aria-hidden="true" style={{ "--rank": `${percent}%` } as React.CSSProperties} />
    </>
  );
}

function Photo({ url }: { url: string }) {
  return (
    <span className={styles.photo}>
      {url && <Image loader={roundImageLoader} src={url} alt="" fill loading="eager" sizes={PHOTO_SIZES} draggable={false} />}
    </span>
  );
}
