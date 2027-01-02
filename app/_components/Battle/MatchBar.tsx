"use client";
// The bar under the site's menu in a match: the way out, who is playing, how the rounds stand, and the rules.
import { useState } from "react";
import Link from "next/link";
import { CircleQuestionMark, LogOut } from "lucide-react";
import { Dialog } from "@/app/components/ui/Dialog";
import { useProfile } from "@/app/_hooks/useProfile";
import type { PlayedRound } from "@/app/lib/battle-match";
import { HAND_SIZE } from "@/app/lib/battle-rules";
import { AvatarIcon } from "../Profile/AvatarIcon";
import { BattleRules } from "./BattleRules";
import { RESULT_TEXT } from "./battle-text";
import { ResultIcon } from "./ResultIcon";
import styles from "./Battle.module.css";

const RULES_TITLE_ID = "battle-rules-title";

interface Props {
  rounds: PlayedRound[];
  /** The round being played, counted from 0. Null while a result is on show. */
  current: number | null;
  isFinished: boolean;
}

export function MatchBar({ rounds, current, isFinished }: Props) {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  return (
    <header className={styles.matchBar}>
      {/* The server saves every round, so leaving loses nothing. */}
      <Link href="/battle" className={styles.leave}>
        <LogOut aria-hidden="true" />
        <span>{isFinished ? "Card battle" : "Save and leave"}</span>
      </Link>
      <Player />
      <Markers rounds={rounds} current={current} />
      <button type="button" aria-label="How card battle works" onClick={() => setIsHelpOpen(true)} className={styles.help}>
        <CircleQuestionMark aria-hidden="true" />
      </button>
      {isHelpOpen && (
        <Dialog labelledBy={RULES_TITLE_ID} onEscape={() => setIsHelpOpen(false)} className={styles.rulesDialog}>
          <h2 id={RULES_TITLE_ID}>How card battle works</h2>
          <BattleRules />
          <button type="button" onClick={() => setIsHelpOpen(false)} className={styles.start}>Got it</button>
        </Dialog>
      )}
    </header>
  );
}

/** Keeps its place while the profile loads, so the bar doesn't move. */
function Player() {
  const profile = useProfile();
  if (!profile) return <span className={styles.player} />;
  const { level, xpIntoLevel, xpForLevel } = profile.progress;
  return (
    <Link href="/profile" aria-label={`Your profile, level ${level}`} className={styles.player}>
      <span className={styles.avatar}><AvatarIcon id={profile.avatarId} /></span>
      <span>
        <b>Level {level}</b>
        <small>{xpIntoLevel.toLocaleString("en-CA")} / {xpForLevel.toLocaleString("en-CA")} XP</small>
        <i className={styles.xp} style={{ "--share": xpIntoLevel / xpForLevel } as React.CSSProperties} />
      </span>
    </Link>
  );
}

function Markers({ rounds, current }: { rounds: PlayedRound[]; current: number | null }) {
  return (
    <ol aria-label="Rounds" className={styles.markers}>
      {Array.from({ length: HAND_SIZE }, (_, i) => {
        const result = rounds[i]?.result;
        return (
          <li key={i} data-result={result} aria-current={i === current ? "step" : undefined}>
            <span className="sr-only">Round {i + 1}{result ? `: ${RESULT_TEXT[result].short}` : ""}</span>
            {result ? <ResultIcon result={result} /> : <span aria-hidden="true">{i + 1}</span>}
          </li>
        );
      })}
    </ol>
  );
}
