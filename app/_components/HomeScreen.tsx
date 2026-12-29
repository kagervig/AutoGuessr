"use client";
// The homepage: today's pack in front of a storm of trading cards, then every game mode.
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/app/components/layout/Navbar";
import { useGameStart, type PackOnScreen } from "@/app/components/GameStart/GameStartProvider";
import { GameMode, MODES } from "@/app/lib/constants";
import type { ModeId } from "@/app/lib/constants";
import type { PackColor } from "@/app/lib/pack-colors";
import { useDailyHistory } from "../_hooks/useDailyHistory";
import { useIsHydrated } from "../_hooks/useIsHydrated";
import { CardStorm } from "./Home/CardStorm";
import { DailyOffer } from "./Home/DailyOffer";
import { ModeStrips } from "./Home/ModeStrips";
import styles from "./Home/Home.module.css";

interface Props {
  // Set when a game couldn't start.
  startError?: string;
  initialMode?: string;
  cotdSlot?: React.ReactNode;
  enabledModes: ModeId[];
  packColor: PackColor;
  /** Cars in the daily pack. */
  cardCount: number;
  /** The day in UTC, as YYYY-MM-DD. */
  today: string;
}

export default function HomeScreen({ startError, initialMode, cotdSlot, enabledModes, packColor, cardCount, today }: Props) {
  const router = useRouter();
  const { begin, isCovering } = useGameStart();
  const { getGameIdForDate } = useDailyHistory();
  const isHydrated = useIsHydrated();

  const visibleModes = MODES.filter((m) => enabledModes.includes(m.id));
  const isDailyFinished = isHydrated && getGameIdForDate(today) !== null;

  async function handleStart(mode: ModeId, pack: HTMLElement | null = null) {
    if (isCovering) return;
    if (mode !== GameMode.Daily) await begin({ mode });
    else if (!isDailyFinished) await begin({ mode, pack: { color: packColor, cardCount, date: today, from: measurePack(pack) } });
    router.push(`/game?${new URLSearchParams({ mode })}`);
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
                  isFinished={isDailyFinished}
                  onStart={(pack) => handleStart(GameMode.Daily, pack)}
                />
              )}
            </div>
          </div>
        </section>
        <ModeStrips
          modes={visibleModes}
          initialMode={initialMode}
          startError={startError}
          getStartLabel={(mode) => (mode === GameMode.Daily && isDailyFinished ? "View Results" : "Start Engine")}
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

function measurePack(pack: HTMLElement | null): PackOnScreen["from"] {
  if (!pack) return null;
  // The box around a tilted pack is wider than the pack, but shares its middle.
  const box = pack.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: pack.offsetWidth };
}
