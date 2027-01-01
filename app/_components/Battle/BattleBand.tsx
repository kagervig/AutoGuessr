// The way into card battle from the homepage. It says how to unlock it until the player has enough cars.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HAND_SIZE } from "@/app/lib/battle-rules";
import type { DeckSummary } from "@/app/lib/player-cards";
import styles from "./Battle.module.css";

/** `status` is null while it loads. The band keeps its height, so nothing below it moves. */
export function BattleBand({ status }: { status: DeckSummary | null }) {
  return (
    <Link href="/battle" className={styles.band}>
      <div>
        <h2>Card battle</h2>
        {status?.battle && <p>{describe(status.battle, status.hasStarterPack)}</p>}
      </div>
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}

function describe({ carCount, hasUnfinished }: NonNullable<DeckSummary["battle"]>, hasStarterPack: boolean): string {
  if (hasUnfinished) return "Your match is waiting. Carry on.";
  if (carCount >= HAND_SIZE) return "Play five cards from your deck.";
  if (hasStarterPack) return "Open your starter pack to unlock it.";
  return `Needs ${HAND_SIZE} different cars. You have ${carCount}.`;
}
