// The rules of card battle, for the page before a match and the help in one.
import { HAND_SIZE, WINS_NEEDED } from "@/app/lib/battle-rules";
import styles from "./Battle.module.css";

export function BattleRules() {
  return (
    <ul className={styles.rules}>
      <li><b>Win {WINS_NEEDED} of {HAND_SIZE} rounds</b> to win the match. You keep your cards even if you lose.</li>
      <li><b>Each stat works once a match,</b> so bring cards that are good at different things.</li>
      <li><b>Rivals are similar to your cars.</b> A supercar meets supercars.</li>
    </ul>
  );
}
