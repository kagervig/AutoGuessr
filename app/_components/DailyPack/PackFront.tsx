// The printed front of the daily pack. Its size and colour come from the CSS variables around it.
import type { Ref } from "react";
import { SteeringWheel } from "./SteeringWheel";
import styles from "./DailyPack.module.css";

interface Props {
  name?: string;
  cardCount: number;
  /** The day as YYYY-MM-DD, for a pack that belongs to one. */
  date?: string;
  ref?: Ref<HTMLDivElement>;
}

export function PackFront({ name = "Daily pack", cardCount, date, ref }: Props) {
  return (
    <div ref={ref} className={styles.print}>
      <i className={styles.crimp} />
      <i className={styles.crimp} />
      <div className={styles.label}>
        <SteeringWheel />
        <b>AutoGuessr</b>
        <span>{name}, {cardCount} cards</span>
        {date && <em>{formatDay(date)}</em>}
      </div>
    </div>
  );
}

function formatDay(date: string): string {
  return new Date(date).toLocaleDateString("en-CA", { day: "numeric", month: "short", timeZone: "UTC" });
}
