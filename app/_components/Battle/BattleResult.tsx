// The end of a match: who won, the XP it gave, and what happened in each round.
import Link from "next/link";
import type { BattleState } from "@/app/lib/battle-match";
import { HAND_SIZE, WINS_NEEDED } from "@/app/lib/battle-rules";
import { formatStat, STAT_TEXT } from "@/app/lib/battle-stats";
import { RewardPanel } from "../Profile/RewardPanel";
import { RESULT_TEXT } from "./battle-text";
import { ResultIcon } from "./ResultIcon";
import styles from "./Battle.module.css";

export function BattleResult({ battle: { id, hand, rounds, isWon } }: { battle: BattleState }) {
  const winCount = rounds.filter(({ result }) => result === "win").length;
  const wasLeft = rounds.length < HAND_SIZE;
  return (
    <div className={styles.result}>
      <h1>{getHeadline(winCount, isWon)}</h1>
      <p>
        {wasLeft
          ? "This match ended when you started another one."
          : `You won ${winCount} of ${HAND_SIZE} rounds.${isWon ? "" : ` It takes ${WINS_NEEDED} to win.`}`}
      </p>
      <div className={styles.buttons}>
        <Link href={`/battle?again=${id}`} className={styles.start}>Play again</Link>
        <Link href="/deck" className={styles.quietLink}>My deck</Link>
      </div>
      <RewardPanel battleId={id} />
      <ol aria-label="Your rounds" className={styles.recap}>
        {rounds.map(({ sequence, carId, stat, result, rival }) => {
          const mine = hand.find((card) => card.carId === carId);
          return (
            <li key={sequence} data-result={result}>
              <ResultIcon result={result} />
              <p>
                <b>{RESULT_TEXT[result].short} on {STAT_TEXT[stat].name.toLowerCase()}</b>
                {mine && <span>{mine.card.vehicle.model}, {formatStat(stat, mine.stats[stat])}</span>}
                <span>{rival.card.vehicle.make} {rival.card.vehicle.model}, {formatStat(stat, rival.value)}</span>
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function getHeadline(winCount: number, isWon: boolean | null): string {
  if (winCount === HAND_SIZE) return "Clean sweep";
  return isWon ? "You win" : "Not this time";
}
