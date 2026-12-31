"use client";
// The podium cards leaderboard: the card storm behind the top three as trading cards, a foil-pack board switcher,
// places 4–20, a play button that dares you to beat the high score, and a sticky bar once it scrolls away.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CardStorm } from "@/app/_components/Home/CardStorm";
import { PlayerAvatar } from "@/app/_components/Profile/PlayerAvatar";
import { useDeckStatus } from "@/app/_hooks/useDeckStatus";
import { useStartGame } from "@/app/_hooks/useStartGame";
import { prefersCalmMotion } from "@/app/_components/DailyPack/motion";
import { GameMode, type ModeId } from "@/app/lib/constants";
import { getModeLabel } from "@/app/lib/modes";
import { getModeStyle } from "@/app/lib/mode-theme";
import { BOARD_PERIODS, formatAmount, type BoardId, type BoardPeriod } from "@/app/lib/leaderboard";
import { getChallenge, shortLabel, type Challenge } from "@/app/lib/leaderboard-challenge";
import { cn } from "@/app/lib/utils";
import type { Leaderboard, LeaderboardEntry } from "@/app/api/leaderboard/route";
import styles from "./PodiumLeaderboard.module.css";

const PERIOD_LABEL: Record<BoardPeriod, string> = { day: "Today", week: "This week", alltime: "All time" };
// The visual podium: second on the left, first raised in the middle, third on the right.
const PODIUM = [
  { row: 1, rank: 2 },
  { row: 0, rank: 1 },
  { row: 2, rank: 3 },
];
const TIER = ["", "holo", "silver", "bronze"];

interface Props {
  initialBoard: BoardId;
  enabledModes: ModeId[];
}

export function PodiumLeaderboard({ initialBoard, enabledModes }: Props) {
  const router = useRouter();
  const deck = useDeckStatus();
  const { startGame } = useStartGame();

  const [board, setBoard] = useState<BoardId>(initialBoard);
  const [period, setPeriod] = useState<BoardPeriod>("alltime");
  const [nonce, setNonce] = useState(0);
  // The fetched result carries the board and period it is for, so loading is derived, never set from an effect.
  const [result, setResult] = useState<{ board: BoardId; period: BoardPeriod; data: Leaderboard | null } | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    fetch(`/api/leaderboard?board=${board}&period=${period}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad status"))))
      .then((d: Leaderboard) => {
        // A late answer from an earlier board or period must not overwrite the current one.
        if (id === requestId.current) setResult({ board, period, data: d });
      })
      .catch(() => {
        if (id === requestId.current) setResult({ board, period, data: null });
      });
  }, [board, period, nonce]);

  const fresh = result !== null && result.board === board && result.period === period;
  const loading = !fresh;
  const error = fresh && result.data === null;
  const data = fresh ? result.data : null;

  const dailyLoading = board === GameMode.Daily && deck === null;
  const dailyStatus = deck?.today ?? "open";
  const challenge =
    data && !dailyLoading
      ? getChallenge({ board, period, entries: data.entries, you: data.you, dailyStatus, enabledModes })
      : null;

  function launch(mode: Challenge["mode"]) {
    if (mode === "cards") router.push("/deck/choose");
    else startGame(mode);
  }

  const entries = data?.entries ?? [];
  const you = data?.you ?? null;

  return (
    <main className={styles.root} style={getModeStyle(board)}>
      <section className={styles.hero}>
        <CardStorm interactive={false} />
        <div className={styles.dusk} aria-hidden="true" />
        <div className={styles.front}>
          <div className={styles.topBar}>
            <button type="button" onClick={() => router.push("/")} className={styles.home}>
              <ArrowLeft className="w-4 h-4" /> Home
            </button>
            <div className={styles.periods} role="tablist">
              {BOARD_PERIODS.map((p) => (
                <button key={p} type="button" role="tab" aria-selected={period === p} onClick={() => setPeriod(p)} className={styles.period}>
                  {PERIOD_LABEL[p]}
                </button>
              ))}
            </div>
          </div>

          <h1 className={styles.title}>{getModeLabel(board)}</h1>
          <p className={styles.ranking}>{rankingLine(board, period)}</p>

          <Podium key={board} board={board} entries={entries} loading={loading} enabledModes={enabledModes} />

          {error ? (
            <div className={styles.dare} role="alert">
              <h2>The board didn&rsquo;t load</h2>
              <p>Your scores are safe.</p>
              <button type="button" className={styles.go} onClick={() => setNonce((n) => n + 1)}>Try again</button>
            </div>
          ) : challenge ? (
            <div className={styles.dare}>
              <h2>{challenge.title}</h2>
              <p>{challenge.text}</p>
              <PlayButton challenge={challenge} onLaunch={launch} />
            </div>
          ) : (
            <div className={styles.dare} aria-busy="true">
              <p>Loading the board</p>
            </div>
          )}
        </div>
      </section>

      <nav className={styles.packs} aria-label="Boards">
        {enabledModes.map((m) => (
          <button key={m} type="button" aria-pressed={board === m} onClick={() => setBoard(m)} className={styles.pack} style={getModeStyle(m)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/home/packs/${m}.webp`} alt="" width={132} height={192} />
            <span>{getModeLabel(m)}</span>
          </button>
        ))}
      </nav>

      {entries.length > 3 && (
        <ol className={styles.rows} start={4}>
          {entries.slice(3).map((e, i) => (
            // Guests can share both a place and initials, and no player id is sent, so the row is its own key.
            <EntryRow key={i} entry={e} board={board} />
          ))}
        </ol>
      )}

      {data && data.total > 0 && (
        <p className={styles.many}>
          {data.total.toLocaleString("en-CA")} player{data.total === 1 ? "" : "s"} {period === "alltime" ? "so far" : PERIOD_LABEL[period].toLowerCase()}
        </p>
      )}

      {challenge && entries.length > 0 && (
        <StickyBar you={you} board={board} challenge={challenge} onLaunch={launch} />
      )}
    </main>
  );
}

function rankingLine(board: BoardId, period: BoardPeriod): string {
  if (board === GameMode.Daily) return period === "week" ? "Every daily you play this week adds up." : "Your best daily. Ties go to the most time left.";
  if (board === GameMode.TimeAttack) return "The most cars named in a single run.";
  if (board === GameMode.HigherLower) return "Your longest streak of right answers.";
  return "Your best single game.";
}

function Podium({ board, entries, loading, enabledModes }: { board: BoardId; entries: LeaderboardEntry[]; loading: boolean; enabledModes: ModeId[] }) {
  const fanRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (loading || !fanRef.current) return;
    const calm = prefersCalmMotion();
    const cards = [...fanRef.current.querySelectorAll<HTMLElement>("[data-slot]")];
    cards.forEach((card, i) => {
      const from = calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(90px) scale(.7)" }, { opacity: 1, transform: "none" }];
      card.animate?.(from, { duration: calm ? 260 : 520, delay: i * (calm ? 40 : 90), easing: "cubic-bezier(.2,.9,.3,1)", fill: "backwards" });
    });
  }, [board, entries, loading]);

  const toggle = (i: number) =>
    setFlipped((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <div className={styles.fan} ref={fanRef}>
      {PODIUM.map(({ row, rank }) => {
        const entry = entries[row];
        if (loading) return <span key={rank} data-slot className={cn(styles.slot, styles[`p${rank}`])}><span className={cn(styles.card, styles.wait)} /></span>;
        if (!entry) {
          return (
            <span key={rank} data-slot className={cn(styles.slot, styles[`p${rank}`])}>
              <span className={cn(styles.card, styles.open)}><b>{ordinal(rank)}</b><small>Up for grabs</small></span>
            </span>
          );
        }
        return (
          <button
            key={rank}
            type="button"
            data-slot
            className={cn(styles.slot, styles[`p${rank}`], flipped.has(row) && styles.over)}
            aria-pressed={flipped.has(row)}
            aria-label={`${ordinal(entry.place)}, ${entry.name}, ${formatAmount(board, entry.score)}. Show places in every mode`}
            onClick={() => toggle(row)}
          >
            <span className={styles.flip}>
              <span className={cn(styles.card, styles.face, styles[TIER[entry.place] ?? ""])}>
                <span className={styles.inner} style={getModeStyle(board)}>
                  <span className={styles.cardTop}>
                    <b>{entry.isTied ? "=" : ""}{entry.place}</b>
                    <em>{entry.isGuest ? "Guest" : `Level ${entry.level}`}</em>
                  </span>
                  <span className={styles.cardPhoto}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/home/modes/${board}.webp`} alt="" />
                    <span className={styles.veil} />
                    <span className={styles.pin}><PlayerAvatar avatarId={entry.avatarId} name={entry.name} hasRing={entry.hasRing} /></span>
                  </span>
                  <b className={styles.cardName}><span style={{ fontSize: `${fitName(entry.name)}em` }}>{entry.name}</span></b>
                  <CardScore amount={formatAmount(board, entry.score)} />
                </span>
              </span>
              <span className={cn(styles.card, styles.back)} style={getModeStyle(board)}>
                <b>{entry.name}</b>
                {enabledModes.map((m) => (
                  <span key={m} style={getModeStyle(m)}><em>{getModeLabel(m)}</em><b>{entry.places[m] ? ordinal(entry.places[m]!) : "–"}</b></span>
                ))}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The number large, and its unit small beside it. */
function CardScore({ amount }: { amount: string }) {
  const [figure, ...unit] = amount.split(" ");
  return (
    <span className={styles.cardScore}>
      <b>{figure}</b> <small>{unit.join(" ")}</small>
    </span>
  );
}

function PlayButton({ challenge, onLaunch }: { challenge: Challenge; onLaunch: (mode: Challenge["mode"]) => void }) {
  const style = challenge.mode !== "cards" ? getModeStyle(challenge.mode) : undefined;
  return (
    <button type="button" className={cn(styles.go, styles.big, challenge.isQuiet && styles.quiet)} style={style} onClick={() => onLaunch(challenge.mode)}>
      {challenge.label}
    </button>
  );
}

function EntryRow({ entry, board }: { entry: LeaderboardEntry; board: BoardId }) {
  return (
    <li className={cn(styles.entry, entry.isYou && styles.you)}>
      <b className={styles.no}>{entry.isTied ? "=" : ""}{entry.place}</b>
      <span className={styles.avatar}><PlayerAvatar avatarId={entry.avatarId} name={entry.name} hasRing={entry.hasRing} /></span>
      <span className={styles.who}>
        <b>{entry.name}</b>
        <small>{entry.isGuest ? "Guest" : `Level ${entry.level}`}</small>
      </span>
      <span className={styles.pts}>
        <b>{formatAmount(board, entry.score)}</b>
        {entry.detail && <small>{entry.detail}</small>}
      </span>
    </li>
  );
}

function StickyBar({ you, board, challenge, onLaunch }: { you: Leaderboard["you"]; board: BoardId; challenge: Challenge; onLaunch: (mode: Challenge["mode"]) => void }) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const big = document.querySelector<HTMLElement>(`.${styles.big}`);
    if (!big || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([x]) => setStuck(!x.isIntersecting && x.boundingClientRect.top < 0));
    observer.observe(big);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={cn(styles.stick, !stuck && styles.hidden)} aria-hidden={!stuck} inert={!stuck}>
      {you ? (
        <>
          <b className={styles.no}>{you.isTied ? "=" : ""}{you.place}</b>
          <span className={styles.who}><b>{you.name}</b><small>{formatAmount(board, you.score)}</small></span>
        </>
      ) : (
        <span className={styles.who}><b>{challenge.title}</b></span>
      )}
      <button type="button" className={styles.go} onClick={() => onLaunch(challenge.mode)}>
        {shortLabel(challenge, Boolean(you), board)}
      </button>
    </div>
  );
}

/** How big a name can be, in ems of the card's text, before it would run off the card. */
function fitName(name: string): number {
  return Math.min(1.75, Math.max(0.9, 17 / name.length));
}

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
