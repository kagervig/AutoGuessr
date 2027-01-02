// The end of a match: the score, the XP it gave, and what happened in each round.
import Link from "next/link";
import type { BattleState } from "@/app/lib/battle-match";
import { HAND_SIZE, WINS_NEEDED } from "@/app/lib/battle-rules";
import { formatStat, STAT_TEXT } from "@/app/lib/battle-stats";
import { DeckCard } from "../Deck/DeckCard";
import { RewardPanel } from "../Profile/RewardPanel";
import { RESULT_TEXT } from "./battle-text";
import { ResultIcon } from "./ResultIcon";
import styles from "./Battle.module.css";

export function BattleResult({ battle: { id, hand, rounds, isWon } }: { battle: BattleState }) {
  const winCount = rounds.filter(({ result }) => result === "win").length;
  const wasLeft = rounds.length < HAND_SIZE;
  return (
    <div className={styles.result} data-won={isWon === true}>
      {isWon && <span aria-hidden="true" className={styles.rays}><i /></span>}
      <p aria-hidden="true" className={styles.score}>
        <b>{winCount}</b><i>-</i><b>{rounds.length - winCount}</b>
      </p>
      <h1>{getHeadline(winCount, isWon, wasLeft)}</h1>
      <p>
        {wasLeft
          ? "This match ended when you started another one."
          : `You won ${winCount} of ${HAND_SIZE} rounds.${isWon ? "" : ` It takes ${WINS_NEEDED} to win. Your cards are safe.`}`}
      </p>
      <RewardPanel battleId={id} />
      <ol aria-label="Your rounds" className={styles.recap}>
        {rounds.map(({ sequence, carId, stat, result, rival }) => {
          const place = hand.findIndex((card) => card.carId === carId);
          const mine = hand[place];
          const { make, model } = rival.card.vehicle;
          return (
            <li key={sequence} data-result={result}>
              {mine && <DeckCard card={mine.card} cardNumber={place + 1} cardCount={HAND_SIZE} />}
              <p>
                <span className={styles.badge} data-result={result}><ResultIcon result={result} /></span>
                <span className="sr-only">{RESULT_TEXT[result].short} on </span>
                {STAT_TEXT[stat].name}
                <span className="sr-only">
                  . {mine && `${mine.card.vehicle.model}, ${formatStat(stat, mine.stats[stat])}. `}
                  {make} {model}, {formatStat(stat, rival.value)}
                </span>
              </p>
              <DeckCard card={rival.card} cardNumber={sequence + 1} cardCount={HAND_SIZE} />
            </li>
          );
        })}
      </ol>
      <div className={styles.buttons}>
        <Link href={`/battle?again=${id}`} className={styles.start}>Play again</Link>
        <Link href="/battle" className={styles.quietLink}>Change my cards</Link>
        <Link href="/deck" className={styles.quietLink}>My deck</Link>
      </div>
    </div>
  );
}

function getHeadline(winCount: number, isWon: boolean | null, wasLeft: boolean): string {
  if (winCount === HAND_SIZE) return "Clean sweep";
  if (isWon) return "You win";
  return winCount === WINS_NEEDED - 1 && !wasLeft ? "One short" : "Not this time";
}
