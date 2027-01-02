"use client";
// The ring binder: its cover, its pages, and turning them by swipe or on request.
import { useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { Ref } from "react";
import { getCoverStyle, type Cover } from "@/app/lib/covers";
import type { DeckBook, DeckPocket } from "@/app/lib/deck-book";
import { clamp, easeInOut, lerp, playKeyframes, prefersCalmMotion, tween, wait } from "../DailyPack/motion";
import { BinderPage } from "./BinderPage";
import { clampSpread, drawLeaf, getTurnPages, type PageTurn } from "./page-turn";
import styles from "./Deck.module.css";

const ONE_PAGE_MS = 650;
const MANY_PAGES_MS = 540;
const LEAF_STAGGER_MS = 80;
const COVER_REST_MS = 180;
const COVER_OPENS_MS = 800;
const COVER_FADES_MS = 240;
const FADE_OUT_MS = 130;
const FADE_IN_MS = 190;
const SWIPE_START = 9;
const CALM_SWIPE = 40;
const SWIPE_DONE = 0.3;
const FLICK_DONE = 0.08;
const FLICK_MS = 320;
const RELEASE_MS = { shortest: 120, extra: 420 };
const PAIR_SWIPE_SHARE = 0.9;
const THICKEST_EDGE = 14;
const THINNEST_EDGE = 3;

export interface BinderHandle {
  turnTo: (page: number) => Promise<void>;
}

interface Props {
  ref: Ref<BinderHandle>;
  book: DeckBook;
  /** Pages on show at once: 1, or 2 facing each other. */
  step: 1 | 2;
  /** The page the player is on, or was on before the screen changed size. */
  page: number;
  hasCover: boolean;
  cover: Cover;
  awayIds: ReadonlySet<string>;
  newIds: ReadonlySet<string>;
  onPageChange: (page: number) => void;
  onOpened: () => void;
  onOpenCard: (pocket: DeckPocket, slot: HTMLElement) => void;
}

interface Swipe {
  pointerId: number;
  startX: number;
  startedAt: number;
  distance: number;
  turn: PageTurn | null;
  share: number;
}

export function Binder({ ref, book, step, page, hasCover, cover, awayIds, newIds, onPageChange, onOpened, onOpenCard }: Props) {
  const spreadRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const leavesRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<Swipe | null>(null);
  const finishTurnRef = useRef<(() => void) | null>(null);
  const isBusyRef = useRef(hasCover);
  const [turn, setTurn] = useState<(PageTurn & { isSwiped: boolean }) | null>(null);
  const [isCovered, setIsCovered] = useState(hasCover);

  const isPair = step === 2;
  const pageCount = book.pages.length;
  const at = clampSpread(page, pageCount, step);
  const last = clampSpread(pageCount - 1, pageCount, step);
  const progress = last === 0 ? 0 : at / last;

  function drawAll({ from, to }: PageTurn, getShare: (index: number) => number) {
    const leaves = [...(leavesRef.current?.children ?? [])] as HTMLElement[];
    leaves.forEach((leaf, index) => drawLeaf(leaf, getShare(index), { index, isForward: to > from, isPair }));
    return leaves.length;
  }

  function endTurn(to: number) {
    onPageChange(to);
    setTurn(null);
    isBusyRef.current = false;
    finishTurnRef.current?.();
    finishTurnRef.current = null;
  }

  const playTurn = useEffectEvent(async (current: PageTurn) => {
    const isForward = current.to > current.from;
    const count = drawAll(current, () => (isForward ? 0 : 1));
    const ms = count > 1 ? MANY_PAGES_MS : ONE_PAGE_MS;
    const shares = Array(count).fill(isForward ? 0 : 1);
    await Promise.all(shares.map(async (_, index) => {
      await wait((isForward ? index : count - 1 - index) * LEAF_STAGGER_MS);
      await tween(ms, (t) => {
        shares[index] = isForward ? t : 1 - t;
        drawAll(current, (i) => shares[i]);
      }, easeInOut);
    }));
    endTurn(current.to);
  });

  const startSwipe = useEffectEvent((current: PageTurn) => {
    drawAll(current, () => swipeRef.current?.share ?? (current.to > current.from ? 0 : 1));
  });

  // Runs before the browser paints, so a leaf is never seen in the wrong place.
  useLayoutEffect(() => {
    if (!turn) return;
    if (turn.isSwiped) startSwipe(turn);
    else playTurn(turn);
  }, [turn]);

  async function turnTo(target: number) {
    const to = clampSpread(target, pageCount, step);
    if (isBusyRef.current || swipeRef.current || to === at) return;
    isBusyRef.current = true;
    if (prefersCalmMotion()) return crossFade(to);
    await new Promise<void>((resolve) => {
      finishTurnRef.current = resolve;
      setTurn({ from: at, to, isSwiped: false });
    });
  }

  async function crossFade(to: number) {
    const spread = spreadRef.current;
    if (spread) await playKeyframes(spread, [{ opacity: 1 }, { opacity: 0 }], { ms: FADE_OUT_MS });
    onPageChange(to);
    if (spread) await playKeyframes(spread, [{ opacity: 0 }, { opacity: 1 }], { ms: FADE_IN_MS });
    isBusyRef.current = false;
  }

  useImperativeHandle(ref, () => ({ turnTo }));

  const openCover = useEffectEvent(async (isStillHere: () => boolean) => {
    const cover = coverRef.current;
    if (cover) {
      await wait(COVER_REST_MS);
      if (!isStillHere()) return;
      if (prefersCalmMotion()) await playKeyframes(cover, [{ opacity: 1 }, { opacity: 0 }], { ms: COVER_FADES_MS });
      else await swingOpen(cover);
      if (!isStillHere()) return;
      setIsCovered(false);
      isBusyRef.current = false;
    }
    onOpened();
  });
  useLayoutEffect(() => {
    let isHere = true;
    openCover(() => isHere);
    return () => { isHere = false; };
  }, []);

  function handlePointerDown(event: React.PointerEvent) {
    if (isBusyRef.current || swipeRef.current || event.button > 0) return;
    if (event.target instanceof Element && event.target.closest("[data-car]")) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    swipeRef.current = {
      pointerId: event.pointerId, startX: event.clientX, startedAt: performance.now(), distance: 0, turn: null, share: 0,
    };
  }

  function handlePointerMove(event: React.PointerEvent) {
    const swipe = swipeRef.current;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    swipe.distance = event.clientX - swipe.startX;
    if (prefersCalmMotion()) return;
    if (!swipe.turn) {
      if (Math.abs(swipe.distance) < SWIPE_START) return;
      const to = at - Math.sign(swipe.distance) * step;
      if (to < 0 || to > last) return;
      swipe.turn = { from: at, to };
      swipe.share = to > at ? 0 : 1;
      setTurn({ ...swipe.turn, isSwiped: true });
    }
    const width = (spreadRef.current?.clientWidth || 1) * (isPair ? PAIR_SWIPE_SHARE : 1);
    const pulled = -swipe.distance / width;
    swipe.share = clamp(swipe.turn.to > at ? pulled : 1 + pulled);
    drawAll(swipe.turn, () => swipe.share);
  }

  async function handlePointerUp(event: React.PointerEvent) {
    const swipe = swipeRef.current;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    swipeRef.current = null;
    if (prefersCalmMotion()) {
      if (Math.abs(swipe.distance) > CALM_SWIPE) turnTo(at - Math.sign(swipe.distance) * step);
      return;
    }
    if (!swipe.turn) return;
    isBusyRef.current = true;
    const { turn: swiped, share } = swipe;
    const isForward = swiped.to > swiped.from;
    const turned = isForward ? share : 1 - share;
    const isFlick = performance.now() - swipe.startedAt < FLICK_MS;
    const isDone = event.type === "pointerup" && (turned > SWIPE_DONE || (isFlick && turned > FLICK_DONE));
    const end = isForward === isDone ? 1 : 0;
    const ms = RELEASE_MS.shortest + RELEASE_MS.extra * Math.abs(end - share);
    await tween(ms, (t) => drawAll(swiped, () => lerp(share, end, t)), easeInOut);
    endTurn(isDone ? swiped.to : swiped.from);
  }

  const turning = turn && getTurnPages(turn, step);
  const under = turning?.under ?? (isPair ? [at, at + 1] : [at]);
  const renderPage = (pageIndex: number | null, key: string | number) => (
    <BinderPage
      key={key}
      book={book}
      pageIndex={pageIndex}
      awayIds={awayIds}
      newIds={newIds}
      isUsable={!turn && !isCovered}
      onOpen={onOpenCard}
    />
  );

  return (
    <div
      className={styles.cover}
      data-pair={isPair}
      style={{
        ...getCoverStyle(cover),
        "--left-edge": `${lerp(THINNEST_EDGE, THICKEST_EDGE, progress)}px`,
        "--right-edge": `${lerp(THICKEST_EDGE, THINNEST_EDGE, progress)}px`,
      } as React.CSSProperties}
    >
      <div
        ref={spreadRef}
        className={styles.spread}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {under.map((pageIndex) => renderPage(pageIndex, pageIndex))}
        <div ref={leavesRef} className={styles.leaves}>
          {turning?.leaves.map(({ front, back }, i) => (
            <div key={i} className={styles.leaf}>
              <div className={styles.leafFront}>{renderPage(front, "front")}</div>
              <div className={styles.leafBack}>{renderPage(back, "back")}</div>
            </div>
          ))}
        </div>
      </div>
      <i className={styles.ring} />
      <i className={styles.ring} />
      <i className={styles.ring} />
      {isCovered && <div ref={coverRef} className={styles.lid} aria-hidden="true"><b>My deck</b></div>}
    </div>
  );
}

async function swingOpen(cover: HTMLElement) {
  const timing = { ms: COVER_OPENS_MS, easing: "ease-in-out" };
  const swing = playKeyframes(cover, [
    { transform: "perspective(1800px) rotateY(0deg)", opacity: 1 },
    { transform: "perspective(1800px) rotateY(-128deg)", opacity: 1, offset: 0.75 },
    { transform: "perspective(1800px) rotateY(-170deg)", opacity: 0 },
  ], timing);
  // The title is on the outside, so it goes once the cover is edge-on.
  const title = cover.firstElementChild;
  if (title instanceof HTMLElement) {
    playKeyframes(title, [{ opacity: 1 }, { opacity: 1, offset: 0.52 }, { opacity: 0, offset: 0.53 }, { opacity: 0 }], timing);
  }
  await swing;
}
