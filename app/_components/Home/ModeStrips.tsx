"use client";
// The game modes as full-width coloured strips. One opens at a time to show its rules and start button.
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { MODES } from "@/app/lib/constants";
import type { ModeId } from "@/app/lib/constants";
import { getModeArt, getModeStyle } from "@/app/lib/mode-theme";
import { getModeRules } from "@/app/lib/modes";
import { cn } from "@/app/lib/utils";
import styles from "./Home.module.css";

interface Props {
  modes: (typeof MODES)[number][];
  initialMode?: string;
  /** Why the initial mode couldn't start. */
  startError?: string;
  getStartLabel: (mode: ModeId) => string;
  onStart: (mode: ModeId) => void;
}

export function ModeStrips({ modes, initialMode, startError, getStartLabel, onStart }: Props) {
  const failedMode = modes.find(({ id }) => id === initialMode)?.id ?? null;
  const [openMode, setOpenMode] = useState<ModeId | null>(failedMode);
  const openRef = useRef<HTMLLIElement>(null);

  // Closing the strip above moves the page, which can push the one just opened out of view.
  useEffect(() => {
    openRef.current?.scrollIntoView({ block: "nearest" });
  }, [openMode]);

  const error = startError && <p role="alert" className={styles.error}>{startError}</p>;

  return (
    <section aria-labelledby="pick-a-mode" className={styles.modes}>
      <h2 id="pick-a-mode">Pick a mode</h2>
      {!failedMode && error}
      <ul>
        {modes.map(({ id, label, description }) => {
          const isOpen = openMode === id;
          const panelId = `mode-${id}`;
          return (
            <li key={id} ref={isOpen ? openRef : null} className={styles.strip} style={getModeStyle(id)}>
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={isOpen ? panelId : undefined}
                  onClick={() => setOpenMode(isOpen ? null : id)}
                  className={styles.stripHead}
                >
                  <span className={styles.stripName}>{label}</span>
                  <span className={styles.stripSummary}>{description}</span>
                  <span className={styles.stripArt}>
                    <Image src={getModeArt(id)} alt="" fill sizes="(min-width: 760px) 500px, 180px" />
                  </span>
                </button>
              </h3>
              {isOpen && (
                <div id={panelId} className={styles.stripPanel}>
                  <p className={styles.panelSummary}>{description}</p>
                  <ul className={styles.rules}>
                    {getModeRules(id).map((rule) => <li key={rule}>{rule}</li>)}
                  </ul>
                  {id === failedMode && error}
                  <button type="button" onClick={() => onStart(id)} className={cn(styles.start, styles.panelStart)}>
                    {getStartLabel(id)}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
