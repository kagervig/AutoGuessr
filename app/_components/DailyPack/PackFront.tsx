// The printed front of the daily pack. Its size and colour come from the CSS variables around it.
import type { Ref } from "react";
import { SteeringWheel } from "./SteeringWheel";
import styles from "./DailyPack.module.css";

interface Props {
  cardCount: number;
  /** The day as YYYY-MM-DD. */
  date: string;
  ref?: Ref<HTMLDivElement>;
}

export function PackFront({ cardCount, date, ref }: Props) {
  return (
    <div ref={ref} className={styles.print}>
      <i className={styles.crimp} />
      <i className={styles.crimp} />
      <div className={styles.label}>
        <SteeringWheel />
        <b>AutoGuessr</b>
        <span>Daily pack, {cardCount} cards</span>
        <em>{formatDay(date)}</em>
      </div>
    </div>
  );
}

function formatDay(date: string): string {
  return new Date(date).toLocaleDateString("en-CA", { day: "numeric", month: "short", timeZone: "UTC" });
}
