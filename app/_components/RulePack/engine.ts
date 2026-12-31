// The Rule Pack's card choreography: foil pack, dealing, swipe/tap/drag and the shrink-away close.
// It animates React-rendered nodes imperatively with element.animate, so the motion survives Reduce Motion.
import { getAsidePose, getDragPose, getRuleCardLayout, type RuleCardLayout } from "./layout";
import type { CardPose } from "./layout";

const TIMING = {
  packIn: 380,
  packShake: 460,
  packLeave: 420,
  deal: 420,
  dealStep: 70,
  aside: 230,
  tuck: 300,
  stepUp: 320,
  leave: 340,
};
const CALM_SPEED = 0.6;
const EASE_OUT = "cubic-bezier(.2,.9,.3,1)";
const SWIPE_DISTANCE = 56;
const TAP_DISTANCE = 6;
const ASIDE_LAYER = 20;
const TOP_LAYER = 10;

/** Modes whose foil pack has already opened on this visit. Their cards deal straight away. */
const openedPacks = new Set<string>();

/** Whether this mode's foil pack has already been torn open earlier this visit. */
export function hasOpenedPack(mode: string): boolean {
  return openedPacks.has(mode);
}

export interface RulePackOptions {
  mode: string;
  /** True when the ? opened it during a game: no foil pack, and it shrinks back to the button. */
  isReplay: boolean;
  /** False where a foil pack is already on screen, as in the Daily. */
  hasPack: boolean;
  isCalm: boolean;
  onClose: () => void;
}

export interface RulePackControls {
  next: (direction?: number) => void;
  close: () => void;
  dispose: () => void;
}

const toTransform = ({ x, y, rotate, scale }: CardPose) =>
  `translate(${x}px,${y}px) rotate(${rotate}deg) scale(${scale})`;

/** Opens the popup inside an already-rendered `root`. Returns controls for the Next and Play buttons. */
export function openRulePack(root: HTMLElement, { mode, isReplay, hasPack, isCalm, onClose }: RulePackOptions): RulePackControls {
  const showsPack = hasPack && !isReplay && !openedPacks.has(mode);
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector);
  const table = find<HTMLElement>("[data-rule-table]")!;
  const foil = find<HTMLElement>("[data-rule-foil]");
  const live = find<HTMLElement>("[data-rule-live]")!;
  const elements = [...root.querySelectorAll<HTMLElement>("[data-rule-card]")];
  const dots = [...root.querySelectorAll<HTMLElement>("[data-rule-dot]")];
  const timers: ReturnType<typeof setTimeout>[] = [];
  const titleOf = (card: number) => elements[card].getAttribute("data-rule-title") ?? "";

  let order = elements.map((_, i) => i);
  let layout: RuleCardLayout;
  let measured = "";
  let isDealt = false;
  let isClosing = false;
  let drag: { startX: number; distance: number } | null = null;

  const toMs = (name: keyof typeof TIMING) => TIMING[name] * (isCalm ? CALM_SPEED : 1);
  const later = (work: () => void, ms: number) => timers.push(setTimeout(work, ms));

  /** Plays from wherever the element is now, so a quick second tap never makes a card jump. */
  function play(element: HTMLElement, frames: Keyframe[], ms: number, { delay = 0, easing = EASE_OUT } = {}) {
    const now = getComputedStyle(element).transform;
    element.getAnimations?.().forEach((animation) => animation.cancel());
    element.style.transform = String(frames[frames.length - 1].transform);
    return element.animate?.([{ transform: now }, ...frames], { duration: ms, delay, easing, fill: "backwards" });
  }

  const getPose = (card: number) => layout.poses[layout.isSpread ? card : order.indexOf(card)];

  /** Returns false when nothing changed. The observer also calls once at the start, which mustn't cut the deal short. */
  function measure() {
    const size = `${table.clientWidth}x${table.clientHeight}`;
    if (size === measured) return false;
    measured = size;
    layout = getRuleCardLayout(table.clientWidth, table.clientHeight);
    root.style.setProperty("--card-width", `${layout.cardWidth}px`);
    root.style.setProperty("--card-height", `${layout.cardHeight}px`);
    root.classList.toggle("is-spread", layout.isSpread);
    return true;
  }

  function place() {
    elements.forEach((element, card) => {
      element.getAnimations?.().forEach((animation) => animation.cancel());
      element.style.transform = toTransform(getPose(card));
      setLayer(card);
    });
    showFront();
  }

  function setLayer(card: number) {
    elements[card].style.zIndex = String(TOP_LAYER - order.indexOf(card));
  }

  function showFront() {
    elements.forEach((element, card) => {
      element.inert = !layout.isSpread && card !== order[0];
    });
    dots.forEach((dot, i) => dot.classList.toggle("is-on", i === order[0]));
  }

  function deal() {
    if (isDealt || isClosing) return;
    isDealt = true;
    root.classList.add("is-dealt");
    place();
    elements.forEach((element, card) => {
      const end = element.style.transform;
      const place = order.indexOf(card);
      element.style.transform = "translate(0,24px) scale(.6)";
      play(element, [{ transform: end }], toMs("deal"), { delay: (elements.length - 1 - place) * toMs("dealStep") });
    });
  }

  function openFoil() {
    if (!foil) return deal();
    const shake = isCalm
      ? [{ transform: "scale(1)" }, { transform: "scale(1.04)" }]
      : [0, -4, 4, -3, 0].map((turn, i) => ({ transform: `rotate(${turn}deg) scale(${1 + i * 0.015})` }));
    foil.animate?.([{ transform: "scale(.7)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: toMs("packIn"), easing: EASE_OUT });
    foil.animate?.(shake, { duration: toMs("packShake"), delay: toMs("packIn") });
    later(() => {
      openedPacks.add(mode);
      // It shrinks away where it is, because nothing is allowed to leave the screen.
      foil.animate?.([{ transform: "scale(1.06)", opacity: 1 }, { transform: "scale(1.12)", opacity: 0 }], { duration: toMs("packLeave"), fill: "forwards" });
      deal();
      later(() => foil.remove(), toMs("packLeave"));
    }, toMs("packIn") + toMs("packShake"));
  }

  function next(direction = -1) {
    if (!isDealt || layout.isSpread) return;
    const card = order[0];
    order = [...order.slice(1), card];
    const aside = toTransform(getAsidePose(layout, table.clientWidth, direction));
    elements[card].style.zIndex = String(ASIDE_LAYER);
    play(elements[card], [{ transform: aside, offset: 0.45 }, { transform: toTransform(getPose(card)) }], toMs("aside") + toMs("tuck"), { easing: "ease-in-out" });
    later(() => setLayer(card), toMs("aside"));
    order.slice(0, -1).forEach((other) => {
      setLayer(other);
      play(elements[other], [{ transform: toTransform(getPose(other)) }], toMs("stepUp"), { delay: toMs("aside") / 2 });
    });
    showFront();
    live.textContent = `Card ${order[0] + 1} of ${elements.length}: ${titleOf(order[0])}`;
  }

  function endDrag() {
    if (!drag) return;
    const { distance } = drag;
    drag = null;
    if (Math.abs(distance) >= SWIPE_DISTANCE) next(Math.sign(distance));
    else if (Math.abs(distance) < TAP_DISTANCE) next();
    else play(elements[order[0]], [{ transform: toTransform(getPose(order[0])) }], toMs("stepUp"));
  }

  /** The browser took the touch for scrolling, so the card goes back where it was. */
  function cancelDrag() {
    if (!drag) return;
    drag = null;
    play(elements[order[0]], [{ transform: toTransform(getPose(order[0])) }], toMs("stepUp"));
  }

  function close() {
    if (isClosing) return;
    isClosing = true;
    timers.forEach(clearTimeout);
    observer?.disconnect();
    const target = document.querySelector("[data-rules-button]")?.getBoundingClientRect();
    const box = root.getBoundingClientRect();
    if (target) root.style.transformOrigin = `${target.left + target.width / 2 - box.left}px ${target.top + target.height / 2 - box.top}px`;
    const animation = root.animate?.([{ transform: "none", opacity: 1 }, { transform: isCalm ? "none" : "scale(.04)", opacity: 0 }], { duration: toMs("leave"), easing: "ease-in", fill: "forwards" });
    const finish = () => onClose();
    if (animation) animation.onfinish = finish;
    else finish();
  }

  function onPointerDown(event: PointerEvent) {
    if (!isDealt || layout.isSpread) return;
    drag = { startX: event.clientX, distance: 0 };
    table.setPointerCapture?.(event.pointerId);
  }
  function onPointerMove(event: PointerEvent) {
    if (!drag) return;
    drag.distance = event.clientX - drag.startX;
    const front = elements[order[0]];
    front.getAnimations?.().forEach((animation) => animation.cancel());
    front.style.transform = toTransform(getDragPose(layout, table.clientWidth, drag.distance));
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowRight") next(1);
    if (event.key === "ArrowLeft") next(-1);
  }

  table.addEventListener("pointerdown", onPointerDown);
  table.addEventListener("pointermove", onPointerMove);
  table.addEventListener("pointerup", endDrag);
  table.addEventListener("pointercancel", cancelDrag);
  root.addEventListener("keydown", onKeyDown);

  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { if (measure() && isDealt) place(); }) : null;
  measure();
  observer?.observe(table);
  root.focus({ preventScroll: true });
  if (showsPack) openFoil();
  else deal();

  function dispose() {
    timers.forEach(clearTimeout);
    observer?.disconnect();
    table.removeEventListener("pointerdown", onPointerDown);
    table.removeEventListener("pointermove", onPointerMove);
    table.removeEventListener("pointerup", endDrag);
    table.removeEventListener("pointercancel", cancelDrag);
    root.removeEventListener("keydown", onKeyDown);
  }

  return { next, close, dispose };
}
