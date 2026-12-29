// Moves one card that the player can pick up, on its own frame loop. It returns home when it is let go.
import { CardBody, toPose } from "./card-body";
import type { Pose, Room } from "./card-body";
import { attachDrag } from "./card-drag";
import { getGlare } from "./layout";
import { toSpring } from "./motion";
import type { TimingName } from "./motion";

const LONGEST_FRAME_SECONDS = 0.032;

interface Options {
  isCalm: boolean;
  start?: Partial<Pose>;
  /** Full-screen cards lean further, and a flick turns them all the way round. */
  isLarge?: boolean;
  canDrag?: () => boolean;
  getHome?: () => Partial<Pose>;
  /** How far the card's middle may go from where the page puts it. */
  getRoom: () => Room;
  onPickUp?: () => void;
  /** Runs each time the card is drawn, with where the light falls on it. */
  onPaint?: (pose: Pose, glare: ReturnType<typeof getGlare>) => void;
  /** Receives where the card was let go. Runs before it heads home. */
  onDrop?: (pose: Pose) => void;
  onTap?: () => void;
}

export interface FreeCard {
  moveTo: (pose: Partial<Pose>, timing: TimingName) => Promise<void>;
  jumpTo: (pose: Partial<Pose>) => void;
  dispose: () => void;
}

export function createFreeCard(element: HTMLElement, options: Options): FreeCard {
  const { isCalm, isLarge = false, getRoom, onPaint } = options;
  const getHome = () => toPose(options.getHome?.());
  const body = new CardBody(options.start ?? options.getHome?.());
  body.isLarge = isLarge;
  let frameId = 0;
  let lastFrameAt = 0;

  function paint() {
    const { x, y, scale, rotateX, rotateY, rotateZ } = body.pose;
    const glare = getGlare(body);
    element.style.transform =
      `translate3d(${x}px,${y}px,0) perspective(1300px) rotateZ(${rotateZ}deg) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${scale})`;
    element.dataset.side = body.isFaceDown ? "back" : "front";
    element.style.setProperty("--glare-x", `${glare.x}%`);
    element.style.setProperty("--glare-y", `${glare.y}%`);
    onPaint?.(body.pose, glare);
  }

  function advance(now: number) {
    body.step(Math.min(LONGEST_FRAME_SECONDS, (now - lastFrameAt) / 1000), getRoom(), isCalm);
    lastFrameAt = now;
    paint();
    frameId = body.isResting ? 0 : requestAnimationFrame(advance);
  }

  function wake() {
    if (frameId) return;
    lastFrameAt = performance.now();
    frameId = requestAnimationFrame(advance);
  }

  function moveTo(pose: Partial<Pose>, timing: TimingName) {
    const arrival = body.moveTo(pose, toSpring(timing, isCalm));
    wake();
    return arrival;
  }

  const detachDrag = attachDrag(element, body, {
    isCalm,
    canDrag: options.canDrag ?? (() => true),
    getHome,
    getRoom,
    onMove: wake,
    onPickUp: () => options.onPickUp?.(),
    onTap: () => options.onTap?.(),
    onRelease: () => {
      const dropped = { ...body.pose };
      moveTo({}, "home");
      body.isThrown = true;
      options.onDrop?.(dropped);
    },
  });
  paint();

  return {
    moveTo,
    jumpTo(pose) {
      body.jumpTo(pose);
      paint();
    },
    dispose() {
      cancelAnimationFrame(frameId);
      detachDrag();
    },
  };
}
