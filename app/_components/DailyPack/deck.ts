// The day's cards as one deck. The same card elements run from the sealed pack to the last round.
import { CardBody, FACE_DOWN, FACE_UP } from "./card-body";
import type { Pose } from "./card-body";
import { attachDrag } from "./card-drag";
import { getDeckPose, getFanPose, getGlare, getRoom, getTableLayout, getZoomPose } from "./layout";
import type { TableLayout } from "./layout";
import { toMs, toSpring, wait } from "./motion";
import type { Spring, TimingName } from "./motion";

const MAX_FRAME_SECONDS = 0.034;
const FIRST_FRAME_MS = 16;
const FALLBACK_SIZE = { width: 390, height: 652 };

const LAYER = { behindDeck: 5, inWrapper: 20, deckFront: 40, zoomed: 65, held: 70 };

const WRAPPER_FILL = 0.87;
const LIFT_SPRING: Spring = { stiffness: 420, damping: 34 };
const RISE_SPRING: Spring = { stiffness: 150, damping: 21 };
const BURST_SPRING: Spring = { stiffness: 260, damping: 27 };
const SHAKE_SPRING: Spring = { stiffness: 260, damping: 9 };
const SHAKE_SPEED = 900;
const ZOOM_NUDGE = { rotateY: 150, rotateX: -60 };

const FAN_STAGGER_MS = 38;
const GATHER_STAGGER_MS = 55;
const STEP_UP_DELAY_MS = 80;
const STEP_UP_STAGGER_MS = 26;

const NEARLY_FACE_UP_DEGREES = 26;

type Glare = ReturnType<typeof getGlare>;

interface Card {
  body: CardBody;
  element: HTMLElement | null;
  /** Told where the light falls each time the card moves. */
  onLight: ((glare: Glare) => void) | null;
}

interface Watcher {
  body: CardBody;
  hasPassed: (pose: Pose) => boolean;
  resolve: () => void;
}

export class Deck {
  layout: TableLayout;
  private cards: Card[];
  /** Card numbers from the front of the deck to the back. */
  private order: number[];
  private stage: "wrapped" | "loose" | "stacked";
  private isZoomed = false;
  private isFrontReady = false;
  private frameId = 0;
  private lastFrameAt = 0;
  private watchers: Watcher[] = [];
  private tapListeners = new Set<() => void>();

  constructor(cardCount: number, answeredCount: number, readonly isCalm: boolean) {
    this.layout = getTableLayout(FALLBACK_SIZE.width, FALLBACK_SIZE.height, cardCount);
    this.stage = answeredCount > 0 ? "stacked" : "wrapped";
    this.order = Array.from({ length: cardCount }, (_, i) => (i + answeredCount) % cardCount);
    this.cards = Array.from({ length: cardCount }, () => ({ body: new CardBody({ rotateY: FACE_DOWN }), element: null, onLight: null }));
    this.settle();
  }

  attach(index: number, element: HTMLElement): () => void {
    const card = this.cards[index];
    card.element = element;
    this.paint(card);
    this.setLayer(index, this.restingLayer(index));
    const detachDrag = attachDrag(element, card.body, {
      isCalm: this.isCalm,
      canDrag: () => this.isFrontReady && this.order[0] === index,
      getHome: () => this.getFrontPose(),
      getRoom: () => getRoom(this.layout, card.body.target.scale),
      onMove: () => this.wake(),
      onPickUp: () => this.setLayer(index, LAYER.held),
      onTap: () => this.tapListeners.forEach((listener) => listener()),
      onRelease: () => {
        const homeward = this.send(card, {}, "home");
        card.body.isThrown = true;
        homeward.then(() => {
          if (!card.body.hold) this.setLayer(index, this.restingLayer(index));
        });
      },
    });
    return () => {
      detachDrag();
      card.element = null;
    };
  }

  /** Calls back when the player taps the front card without dragging it. */
  onFrontTap(listener: () => void): () => void {
    this.tapListeners.add(listener);
    return () => this.tapListeners.delete(listener);
  }

  lightCard(index: number, onLight: (glare: Glare) => void) {
    this.cards[index].onLight = onLight;
    this.paint(this.cards[index]);
  }

  setLayout(layout: TableLayout) {
    this.layout = layout;
    if (this.stage === "stacked") this.restack("stepUp");
    else if (this.stage === "wrapped") this.settle();
  }

  dispose() {
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
  }

  get elements(): HTMLElement[] {
    return this.cards.flatMap(({ element }) => element ?? []);
  }

  liftFromWrapper(distance: number) {
    this.cards.forEach((card) => this.sendWith(card, { y: this.layout.wrapper.y - distance }, LIFT_SPRING));
  }

  riseInWrapper(distance: number) {
    this.cards.forEach((card, i) =>
      this.sendWith(card, { y: this.layout.wrapper.y - distance - i * 0.6 }, RISE_SPRING),
    );
  }

  burstInWrapper() {
    const scale = this.getWrappedScale() * 1.1;
    this.cards.forEach((card, i) =>
      this.sendWith(card, { scale, rotateZ: this.isCalm ? 0 : Math.sin(i * 5) * 7 }, BURST_SPRING),
    );
  }

  async fan(): Promise<void> {
    this.stage = "loose";
    await Promise.all(
      this.cards.map(async (card, i) => {
        await wait(i * FAN_STAGGER_MS);
        await this.send(card, getFanPose(this.layout, i, this.cards.length), "fan");
      }),
    );
  }

  async gather(): Promise<void> {
    const backToFront = [...this.order].reverse();
    await Promise.all(
      backToFront.map(async (index, i) => {
        await wait(i * GATHER_STAGGER_MS);
        const depth = this.order.indexOf(index);
        this.setLayer(index, LAYER.deckFront - depth);
        await this.send(this.cards[index], getDeckPose(this.layout, depth), "gather");
      }),
    );
    this.stage = "stacked";
  }

  /** Turns the front card over. Resolves as soon as its face can be seen, before it has settled. */
  async flipFront(): Promise<void> {
    const card = this.front;
    const { deckY, deckScale } = this.layout;
    this.send(card, { y: deckY - 30, scale: deckScale * 1.06 }, "stepUp");
    await this.passes(card.body, (pose) => pose.y < deckY - 20);
    this.send(card, { ...getDeckPose(this.layout, 0), rotateY: FACE_UP }, "flip");
    await this.passes(card.body, (pose) => pose.rotateY < NEARLY_FACE_UP_DEGREES);
    this.isFrontReady = true;
  }

  async setZoomed(isZoomed: boolean): Promise<void> {
    const card = this.front;
    this.isZoomed = isZoomed;
    card.body.isLarge = isZoomed;
    this.setLayer(this.order[0], this.restingLayer(this.order[0]));
    await this.send(card, this.getFrontPose(), isZoomed ? "zoom" : "stepUp");
  }

  /** Zooms the front card, then rocks it to show that it can be moved. */
  async presentFront(): Promise<void> {
    const { body } = this.front;
    const settled = this.setZoomed(true);
    if (!this.isCalm) {
      await this.passes(body, (pose) => pose.scale > 0.97);
      if (!body.hold && this.isZoomed) {
        body.push(ZOOM_NUDGE);
        this.wake();
      }
    }
    await settled;
  }

  shakeFront() {
    if (this.isCalm) return;
    const { body } = this.front;
    this.sendWith(this.front, {}, SHAKE_SPRING);
    body.push({ x: SHAKE_SPEED });
  }

  /** Front to back: up and out, round the side, then in behind the others while they step forward. */
  async tuckFront(): Promise<void> {
    const index = this.order[0];
    const card = this.cards[index];
    const { deckScale, cardWidth, deckY } = this.layout;
    const side = cardWidth * deckScale * 0.98;
    const turn = this.isCalm ? {} : { rotateX: 6, rotateY: -34, rotateZ: 13 };

    this.isFrontReady = false;
    this.isZoomed = false;
    card.body.isLarge = false;
    card.body.hold = null;
    this.setLayer(index, LAYER.zoomed);
    this.send(card, { x: side, y: deckY - 34, scale: deckScale * 0.86, ...turn }, "shuffleOut");
    await this.passes(card.body, (pose) => pose.x > side * 0.8 && pose.scale < deckScale * 1.2);

    this.order.push(...this.order.splice(0, 1));
    this.setLayer(index, LAYER.behindDeck);
    const last = this.order.length - 1;
    this.send(card, { ...getDeckPose(this.layout, last), rotateY: FACE_UP }, "shuffleIn");
    this.order.slice(0, last).forEach((other, depth) => {
      this.setLayer(other, LAYER.deckFront - depth);
      const stepUp = () => this.send(this.cards[other], getDeckPose(this.layout, depth), "stepUp");
      // The next front card goes first, so this never lands on top of its flip.
      if (depth === 0) stepUp();
      else wait(STEP_UP_DELAY_MS + depth * STEP_UP_STAGGER_MS).then(stepUp);
    });
    await this.passes(card.body, (pose) => pose.x < side * 0.35);
    this.setLayer(index, LAYER.deckFront - last);
  }

  private get front(): Card {
    return this.cards[this.order[0]];
  }

  /** Where the front card belongs once it is face up. */
  private getFrontPose(): Pose {
    return this.isZoomed ? getZoomPose(this.layout) : { ...getDeckPose(this.layout, 0), rotateY: FACE_UP };
  }

  private send(card: Card, pose: Partial<Pose>, timing: TimingName): Promise<void> {
    return this.sendWith(card, pose, toSpring(timing, this.isCalm));
  }

  private sendWith(card: Card, pose: Partial<Pose>, spring: Spring): Promise<void> {
    const arrival = card.body.moveTo(pose, spring);
    this.wake();
    return arrival;
  }

  private restack(timing: TimingName) {
    this.order.forEach((index, depth) => {
      const card = this.cards[index];
      if (card.body.hold) return;
      const isZoomedCard = depth === 0 && this.isZoomed;
      this.send(card, isZoomedCard ? getZoomPose(this.layout) : getDeckPose(this.layout, depth), timing);
    });
  }

  private settle() {
    if (this.stage === "wrapped") {
      const pose = { y: this.layout.wrapper.y, scale: this.getWrappedScale() };
      this.cards.forEach(({ body }) => body.jumpTo(pose));
    } else {
      this.order.forEach((index, depth) => this.cards[index].body.jumpTo(getDeckPose(this.layout, depth)));
    }
    this.cards.forEach((card) => this.paint(card));
  }

  private getWrappedScale(): number {
    return (this.layout.wrapper.width * WRAPPER_FILL) / this.layout.cardWidth;
  }

  private restingLayer(index: number): number {
    if (this.stage === "wrapped") return LAYER.inWrapper - index;
    const depth = this.order.indexOf(index);
    return depth === 0 && this.isZoomed ? LAYER.zoomed : LAYER.deckFront - depth;
  }

  private setLayer(index: number, layer: number) {
    const { element } = this.cards[index];
    if (element) element.style.zIndex = String(layer);
  }

  /** Resolves when the card passes a point on its way, or stops before reaching it. */
  private passes(body: CardBody, hasPassed: Watcher["hasPassed"]): Promise<void> {
    return new Promise((resolve) => {
      this.watchers.push({ body, hasPassed, resolve });
      this.wake();
    });
  }

  private wake() {
    if (this.frameId) return;
    this.lastFrameAt = performance.now() - FIRST_FRAME_MS;
    this.frameId = requestAnimationFrame(this.advance);
  }

  private advance = () => {
    const now = performance.now();
    const seconds = Math.min(MAX_FRAME_SECONDS, Math.max(0.001, (now - this.lastFrameAt) / 1000));
    this.lastFrameAt = now;
    for (const card of this.cards) {
      if (card.body.isResting) continue;
      card.body.step(seconds, getRoom(this.layout, card.body.pose.scale), this.isCalm);
      this.paint(card);
    }
    this.watchers = this.watchers.filter(({ body, hasPassed, resolve }) => {
      if (!hasPassed(body.pose) && !body.isResting) return true;
      resolve();
      return false;
    });
    const isMoving = this.cards.some(({ body }) => !body.isResting);
    this.frameId = isMoving ? requestAnimationFrame(this.advance) : 0;
  };

  private paint({ body, element, onLight }: Card) {
    if (!element) return;
    const { x, y, scale, rotateX, rotateY, rotateZ } = body.pose;
    element.style.transform =
      `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) perspective(1300px) ` +
      `rotateZ(${rotateZ.toFixed(2)}deg) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    element.dataset.side = body.isFaceDown ? "back" : "front";
    const glare = getGlare(body);
    element.style.setProperty("--glare-x", `${glare.x.toFixed(1)}%`);
    element.style.setProperty("--glare-y", `${glare.y.toFixed(1)}%`);
    element.style.setProperty("--glare", glare.strength.toFixed(2));
    onLight?.(glare);
  }
}

export function waitFor(timing: TimingName, isCalm: boolean, share = 1): Promise<void> {
  return wait(toMs(timing, isCalm, share));
}
