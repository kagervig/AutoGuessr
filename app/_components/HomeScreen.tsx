"use client";
// The homepage: today's pack in front of a storm of trading cards, then every game mode.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/app/components/layout/Navbar";
import { GameMode, MODES } from "@/app/lib/constants";
import type { ModeId } from "@/app/lib/constants";
import type { PackColor } from "@/app/lib/pack-colors";
import { useDailyHistory } from "../_hooks/useDailyHistory";
import { useDeckStatus } from "../_hooks/useDeckStatus";
import { useIsHydrated } from "../_hooks/useIsHydrated";
import { useStartGame } from "../_hooks/useStartGame";
import { BattleBand } from "./Battle/BattleBand";
import { DeckBand } from "./Deck/DeckBand";
import { CardStorm } from "./Home/CardStorm";
import { DailyOffer } from "./Home/DailyOffer";
import { ModeStrips } from "./Home/ModeStrips";
import styles from "./Home/Home.module.css";

const DAILY_STRIP_LABELS = { open: "Start Engine", waiting: "Choose your cards", done: "View Results" };

interface Props {
  // Set when a game couldn't start.
  startError?: string;
  initialMode?: string;
  cotdSlot?: React.ReactNode;
  enabledModes: ModeId[];
  isBattleOn: boolean;
  packColor: PackColor;
  /** Cars in the daily pack. */
  cardCount: number;
  /** The day in UTC, as YYYY-MM-DD. */
  today: string;
}

export default function HomeScreen({ startError, initialMode, cotdSlot, enabledModes, isBattleOn, packColor, cardCount, today }: Props) {
  const router = useRouter();
  const { startGame, startDaily, openGame } = useStartGame();
  const { getGameIdForDate } = useDailyHistory();
  const isHydrated = useIsHydrated();
  const deckStatus = useDeckStatus();

  const visibleModes = MODES.filter((m) => enabledModes.includes(m.id));
  const isDailyFinished = isHydrated && getGameIdForDate(today) !== null;
  const dailyState = getDailyState();

  async function handleStart(mode: ModeId, pack: HTMLElement | null = null) {
    if (mode !== GameMode.Daily) await startGame(mode);
    else if (dailyState === "waiting") router.push("/deck/choose");
    else if (dailyState === "done") openGame(mode);
    else await startDaily({ color: packColor, cardCount, date: today }, pack);
  }

  function getDailyState() {
    // The browser remembers its last player, who may be someone else, so it only fills in until the server answers.
    return deckStatus?.today ?? (isDailyFinished ? "done" : "open");
  }

  return (
    <div className={styles.page}>
      <Navbar isClear />
      <main>
        <section className={styles.hero}>
          <CardStorm />
          <div className={styles.front}>
            <h1>Autoguessr</h1>
            <p className={styles.tagline}>Identify. Compete. Dominate.</p>
            <div className={styles.offers}>
              {cotdSlot}
              {enabledModes.includes(GameMode.Daily) && (
                <DailyOffer
                  packColor={packColor}
                  cardCount={cardCount}
                  today={today}
                  state={dailyState}
                  onStart={(pack) => handleStart(GameMode.Daily, pack)}
                />
              )}
            </div>
          </div>
        </section>
        <DeckBand status={deckStatus} />
        {isBattleOn && <BattleBand status={deckStatus} />}
        <ModeStrips
          modes={visibleModes}
          initialMode={initialMode}
          startError={startError}
          getStartLabel={(mode) => (mode === GameMode.Daily ? DAILY_STRIP_LABELS[dailyState] : "Start Engine")}
          onStart={handleStart}
        />
      </main>
      <footer className={styles.legal}>
        <Link href="/terms">Terms of Service</Link>
        <Link href="/privacy">Privacy Policy</Link>
      </footer>
    </div>
  );
}
