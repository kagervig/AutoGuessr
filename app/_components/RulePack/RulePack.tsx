"use client";
// The Rule Pack popup: four cards that explain a mode, dealt from a foil pack, replacing the old scoring intro.
import { Fragment, useEffect, useId, useRef } from "react";
import { Dialog } from "@/app/components/ui/Dialog";
import { prefersCalmMotion } from "@/app/lib/motion";
import { getModeArt, getModeStyle } from "@/app/lib/mode-theme";
import { getModeLabel } from "@/app/lib/modes";
import { MODE_RULES, PAST_DAILY_RULES } from "@/app/lib/mode-rules";
import type { GameMode } from "@/app/lib/constants";
import { hasOpenedPack, openRulePack, type RulePackControls } from "./engine";
import styles from "./RulePack.module.css";

// Three cards from the deck, fanned out behind the reward text.
const FAN_CARDS = ["/home/storm/puma-holo.webp", "/home/storm/twingo-holo.webp", "/home/storm/ranger-holo.webp"];

interface Props {
  mode: GameMode;
  /** True when the ? opened it during a game: no foil pack, and "Back to the game" instead of "Play". */
  isReplay?: boolean;
  /** False where a foil pack is already on screen, as in the Daily. */
  hasPack?: boolean;
  /** True for a daily from an earlier day. */
  isPast?: boolean;
  isHidden: boolean;
  onHiddenChange: (isHidden: boolean) => void;
  onClose: () => void;
}

/** Wraps +/× in <s> so they can be set in the readable text face, not Anton's tiny signs. */
function renderValue(value: string) {
  return value.split(/([+×])/).filter(Boolean).map((part, i) =>
    part === "+" || part === "×" ? <s key={i}>{part}</s> : <Fragment key={i}>{part}</Fragment>,
  );
}

export function RulePack({ mode, isReplay = false, hasPack = true, isPast = false, isHidden, onHiddenChange, onClose }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<RulePackControls | null>(null);
  const titleId = useId();

  const name = getModeLabel(mode);
  const rules = isPast ? PAST_DAILY_RULES : MODE_RULES[mode];
  const showsPack = useRef(hasPack && !isReplay && !hasOpenedPack(mode)).current;

  const cards = [
    {
      title: "How to play",
      body: (
        <ol>
          {rules.steps.map((step, i) => (
            <li key={step}><b>{i + 1}</b><span>{step}</span></li>
          ))}
        </ol>
      ),
    },
    {
      title: "Points",
      body: (
        <ul>
          {rules.points.map(({ label, value }) => (
            <li key={label}><span>{label}</span><b>{renderValue(value)}</b></li>
          ))}
        </ul>
      ),
    },
    {
      title: "Tip",
      body: (
        <>
          {/* Plain img: these are animated imperatively via element.animate, which next/image's wrapper would fight. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className={styles.art}><img src={getModeArt(mode)} alt="" /></div>
          <p>{rules.tip}</p>
        </>
      ),
    },
    {
      title: rules.reward.title,
      body: (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className={styles.fan}>{FAN_CARDS.map((src) => <img key={src} src={src} alt="" />)}</div>
          <p>{rules.reward.text}</p>
        </>
      ),
    },
  ];

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const controls = openRulePack(root, { mode, isReplay, hasPack, isCalm: prefersCalmMotion(), onClose });
    controlsRef.current = controls;
    return () => controls.dispose();
    // The choreography is set up once per open; its inputs do not change while the popup is on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Dialog labelledBy={titleId} onEscape={() => controlsRef.current?.close()} className={styles.panel}>
      <div ref={rootRef} className={styles.rulePack} data-mode={mode} tabIndex={-1} style={getModeStyle(mode)}>
        <h2 id={titleId}>{name}</h2>
        <div data-rule-table>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {showsPack && <img data-rule-foil src={`/home/packs/${mode}.webp`} alt="" />}
          {cards.map((card) => (
            <section key={card.title} data-rule-card data-rule-title={card.title} aria-label={card.title}>
              <div>
                <h3>{card.title}</h3>
                {card.body}
              </div>
            </section>
          ))}
        </div>
        <div className={styles.foot}>
          <div className={styles.pager}>
            <span className={styles.dots} aria-hidden="true">
              {cards.map((card) => <i key={card.title} data-rule-dot />)}
            </span>
            <button type="button" className={styles.next} onClick={() => controlsRef.current?.next()}>
              Next card
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>
            </button>
          </div>
          <button type="button" className={styles.play} onClick={() => controlsRef.current?.close()}>
            {isReplay ? "Back to the game" : "Play"}
          </button>
          <button
            type="button"
            className={styles.hide}
            role="checkbox"
            aria-checked={isHidden}
            onClick={() => onHiddenChange(!isHidden)}
          >
            <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6" /></svg></i>
            Don&rsquo;t show this again
          </button>
        </div>
        <p data-rule-live className={styles.live} aria-live="polite" />
      </div>
    </Dialog>
  );
}
