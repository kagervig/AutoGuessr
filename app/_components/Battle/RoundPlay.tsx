"use client";
// The round to be played: the player's card and the rival side by side, the call, and the cards left in the hand.
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { BattleState, HandCard, PlayedRound } from "@/app/lib/battle-match";
import { type BattleCall, type BattleMode, HAND_SIZE } from "@/app/lib/battle-rules";
import { BATTLE_STATS, type BattleStatKey, formatStat, STAT_TEXT } from "@/app/lib/battle-stats";
import { ROUND_IMAGE_SIZES } from "@/app/lib/round-image";
import { CardBack } from "../DailyPack/CardBack";
import { DeckCard } from "../Deck/DeckCard";
import { describeRank, describeStakes, nameCall, RESULT_TEXT } from "./battle-text";
import { CarPhoto } from "./CarPhoto";
import { ResultIcon } from "./ResultIcon";
import { STAT_ICONS } from "./stat-icons";
import styles from "./Battle.module.css";

/** Lower is on the left, the way the bars under the stats point. */
const CALLS = [
  { call: "lower", Icon: ArrowDown },
  { call: "higher", Icon: ArrowUp },
] as const;
const MIDDLE_RANK = 50;
/** So a car close to the middle still shows which side it's on. */
const SHORTEST_BAR = 3;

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
  const rank = stat && card.ranks ? card.ranks[BATTLE_STATS.indexOf(stat)] : null;

  return (
    <>
      <p className={styles.roundHead}>
        <b>Round {rounds.length + 1}</b> <span>{describeStakes(rounds.map(({ result }) => result))}</span>
      </p>
      <div className={styles.twins}>
        <Rival mode={mode} photoUrl={rivalPhotoUrl} stat={stat} />
        <MyCard card={card} stat={stat} rounds={rounds} isDisabled={isSending} onChoose={setStat} />
      </div>
      <section aria-label="Your call" className={styles.act}>
        <p role="alert">{error}</p>
        <p aria-live="polite" className={styles.ask}>
          {stat ? (
            <>
              <b>{STAT_TEXT[stat].name}: {formatStat(stat, card.stats[stat])}</b>{" "}
              <span>{rank === null ? "Rivals are usually close to your car." : `${describeRank(stat, rank)}.`}</span>
            </>
          ) : (
            <>
              <b>Pick a stat to play</b>{" "}
              <span>{card.ranks ? "The longer the bar, the safer the call." : "Each one works once a match."}</span>
            </>
          )}
        </p>
        <div className={styles.calls}>
          {CALLS.map(({ call, Icon }) => {
            const label = nameCall(stat, call);
            return (
              <button
                key={call}
                type="button"
                data-call={call}
                disabled={isSending || !stat}
                onClick={() => stat && onCall(card.carId, stat, call)}
              >
                <Icon aria-hidden="true" />
                <span><b style={{ "--letters": label.length } as React.CSSProperties}>{label}</b> <small>than the rival</small></span>
              </button>
            );
          })}
        </div>
      </section>
      <Hand hand={hand} rounds={rounds} chosenId={card.carId} isDisabled={isSending} onChoose={setCard} />
    </>
  );
}

interface RivalProps {
  mode: BattleMode;
  photoUrl: string | null;
  /** The stat the player is about to play, which lights up here too. */
  stat: BattleStatKey | null;
}

/** Every rival gets the same blue panel, because its maker's own colours would give the car away. */
function Rival({ mode, photoUrl, stat }: RivalProps) {
  const isHidden = mode === "blind";
  return (
    <section aria-label="The rival" className={styles.rival}>
      <header>
        {isHidden ? <span className={styles.photo}><CardBack /></span> : <CarPhoto url={photoUrl} sizes={ROUND_IMAGE_SIZES} alt="The rival car" />}
        <p>The rival</p>
        <h2>{isHidden ? "Face down" : "Name hidden"}</h2>
      </header>
      <ul aria-hidden="true">
        {BATTLE_STATS.map((key) => {
          const Icon = STAT_ICONS[key];
          return (
            <li key={key} data-chosen={key === stat}>
              <Icon />
              <span>{STAT_TEXT[key].name}</span>
              <b>?</b>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface MyCardProps {
  card: HandCard;
  stat: BattleStatKey | null;
  rounds: PlayedRound[];
  isDisabled: boolean;
  onChoose: (stat: BattleStatKey) => void;
}

function MyCard({ card, stat, rounds, isDisabled, onChoose }: MyCardProps) {
  const chosenRef = useRef<HTMLButtonElement>(null);
  const { make, model, year } = card.card.vehicle;

  // The call covers the bottom of a phone's screen, so the stat it is about moves clear of it.
  useEffect(() => {
    if (stat) chosenRef.current?.scrollIntoView({ block: "nearest" });
  }, [stat]);

  return (
    <section aria-label={`Your card: ${make} ${model}, ${year}`} className={styles.mine}>
      <header style={{ "--letters": model.length } as React.CSSProperties}>
        <CarPhoto url={card.card.imageUrl} sizes={ROUND_IMAGE_SIZES} />
        <p><span>{make}</span> <span>{year}</span></p>
        <h2>{model}</h2>
      </header>
      <ul>
        {BATTLE_STATS.map((key, i) => {
          const Icon = STAT_ICONS[key];
          const played = rounds.find((round) => round.stat === key);
          return (
            <li key={key}>
              <button
                ref={key === stat ? chosenRef : undefined}
                type="button"
                aria-pressed={key === stat}
                disabled={isDisabled || played !== undefined}
                data-used={played !== undefined}
                onClick={() => onChoose(key)}
              >
                <Icon aria-hidden="true" />
                <span>{STAT_TEXT[key].name}</span>{" "}
                {played && (
                  <small>
                    <span className="sr-only">Used, {RESULT_TEXT[played.result].short.toLowerCase()} in </span>
                    <span className={styles.badge} data-result={played.result}><ResultIcon result={played.result} /></span>
                    Round {played.sequence + 1}
                  </small>
                )}
                <b>{formatStat(key, card.stats[key])}</b>
                {card.ranks && !played && <RankBar stat={key} rank={card.ranks[i]} />}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Grows from the middle towards the call the car suits: left for lower, right for higher. */
function RankBar({ stat, rank }: { stat: BattleStatKey; rank: number }) {
  const percent = Math.round(rank * 100);
  const isHigh = percent >= MIDDLE_RANK;
  const length = Math.max(SHORTEST_BAR, Math.abs(percent - MIDDLE_RANK));
  const start = isHigh ? MIDDLE_RANK : MIDDLE_RANK - length;
  return (
    <>
      <span className="sr-only">, {describeRank(stat, rank)}</span>
      <i aria-hidden="true" data-call={isHigh ? "higher" : "lower"}>
        <i style={{ left: `${start}%`, width: `${length}%` }} />
      </i>
    </>
  );
}

interface HandProps {
  hand: HandCard[];
  rounds: PlayedRound[];
  chosenId: string;
  isDisabled: boolean;
  onChoose: (card: HandCard) => void;
}

function Hand({ hand, rounds, chosenId, isDisabled, onChoose }: HandProps) {
  return (
    <section aria-label="Your hand" className={styles.hand}>
      <p>Your hand. Tap a card to swap it in.</p>
      <ul>
        {hand.map((option, i) => {
          const result = rounds.find((round) => round.carId === option.carId)?.result;
          const { make, model } = option.card.vehicle;
          return (
            <li key={option.carId}>
              <button
                type="button"
                aria-label={`${make} ${model}${result ? `, ${RESULT_TEXT[result].short}` : ""}`}
                aria-pressed={option.carId === chosenId}
                disabled={isDisabled || result !== undefined}
                data-played={result !== undefined}
                onClick={() => onChoose(option)}
              >
                <DeckCard card={option.card} cardNumber={i + 1} cardCount={HAND_SIZE} />
                {result && <span className={styles.badge} data-result={result}><ResultIcon result={result} /></span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
