// Lets a finger carry a card. Two fingers also turn and size it, and letting go throws it.
import type { CardBody, Pose, Room } from "./card-body";
import { softenEdge } from "./layout";
import { clamp } from "./motion";

type Point = [number, number];

interface DragOptions {
  isCalm: boolean;
  canDrag: () => boolean;
  /** Where the card returns to when it is let go. */
  getHome: () => Pose;
  getRoom: () => Room;
  onMove: () => void;
  onPickUp: () => void;
  onTap: () => void;
  onRelease: () => void;
}

const TAP_DISTANCE = 7;
const TAP_MS = 500;
const FLICK_SPEED = 750;
const FLICK_MEMORY_MS = 90;
const MAX_THROW_SPEED = 2600;
const MAX_PINCH_LARGE = 1.9;
const MAX_PINCH_SMALL = 1.3;
const MIN_PINCH = 0.5;
const FULL_TURN = 360;
const TO_DEGREES = 180 / Math.PI;

export function attachDrag(element: HTMLElement, body: CardBody, options: DragOptions): () => void {
  const pointers = new Map<number, Point>();
  let base: Pose = { ...body.target };
  let offset: Point = [0, 0];
  let pinch: { distance: number; angle: number; scale: number; rotateZ: number } | null = null;
  let travelled = 0;
  let pressedAt = 0;
  let movedAt = 0;
  let sidewaysSpeed = 0;

  function getMiddle(): Point {
    const points = [...pointers.values()];
    const sum = points.reduce(([x, y], point) => [x + point[0], y + point[1]], [0, 0]);
    return [sum[0] / points.length, sum[1] / points.length];
  }

  function getSpread() {
    const [a, b] = [...pointers.values()];
    return {
      distance: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
      angle: Math.atan2(b[1] - a[1], b[0] - a[0]) * TO_DEGREES,
    };
  }

  function anchor() {
    const middle = getMiddle();
    offset = [middle[0] - body.pose.x, middle[1] - body.pose.y];
    pinch = pointers.size > 1 ? { ...getSpread(), scale: body.pose.scale, rotateZ: body.pose.rotateZ } : null;
  }

  function handleDown(event: PointerEvent) {
    if (!options.canDrag()) return;
    event.preventDefault();
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    element.setPointerCapture?.(event.pointerId);
    if (pointers.size === 1) {
      const box = element.getBoundingClientRect();
      base = { ...body.target };
      travelled = 0;
      sidewaysSpeed = 0;
      pressedAt = performance.now();
      body.isThrown = false;
      body.hold = {
        grip: [
          clamp((event.clientX - box.left) / (box.width || 1) - 0.5, -0.5, 0.5),
          clamp((event.clientY - box.top) / (box.height || 1) - 0.5, -0.5, 0.5),
        ],
        pull: [0, 0],
      };
      options.onPickUp();
    }
    anchor();
    body.isResting = false;
    options.onMove();
  }

  function handleMove(event: PointerEvent) {
    const previous = pointers.get(event.pointerId);
    if (!previous || !body.hold) return;
    const now = performance.now();
    const elapsedMs = Math.max(4, now - movedAt);
    const speed = ((event.clientX - previous[0]) / elapsedMs) * 1000;
    sidewaysSpeed = elapsedMs > FLICK_MEMORY_MS ? 0 : (sidewaysSpeed + speed) / 2;
    movedAt = now;
    travelled += Math.hypot(event.clientX - previous[0], event.clientY - previous[1]);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (travelled < TAP_DISTANCE) return;

    const middle = getMiddle();
    const x = middle[0] - offset[0];
    const y = middle[1] - offset[1];
    const room = options.getRoom();
    body.hold.pull = [x - base.x, y - base.y];
    body.target.x = softenEdge(x, room.x);
    body.target.y = softenEdge(y, room.y);
    if (pinch && pointers.size > 1) {
      const spread = getSpread();
      const largest = body.isLarge ? MAX_PINCH_LARGE : base.scale * MAX_PINCH_SMALL;
      body.target.scale = clamp((pinch.scale * spread.distance) / pinch.distance, base.scale * MIN_PINCH, largest);
      if (!options.isCalm) body.target.rotateZ = pinch.rotateZ + spread.angle - pinch.angle;
    }
    body.isResting = false;
    options.onMove();
  }

  function handleUp(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return;
    // The game took the card back mid-drag, to shuffle it away.
    if (!body.hold) {
      pointers.clear();
      return;
    }
    if (pointers.size > 0) {
      anchor();
      return;
    }
    const now = performance.now();
    body.hold = null;
    body.velocity.x = clamp(body.velocity.x, -MAX_THROW_SPEED, MAX_THROW_SPEED);
    body.velocity.y = clamp(body.velocity.y, -MAX_THROW_SPEED, MAX_THROW_SPEED);
    const home = options.getHome();
    Object.assign(body.target, home);

    const isTap = event.type === "pointerup" && travelled < TAP_DISTANCE && now - pressedAt < TAP_MS;
    const isFlick = now - movedAt < FLICK_MEMORY_MS && Math.abs(sidewaysSpeed) > FLICK_SPEED;
    if (!isTap && isFlick && body.isLarge && !options.isCalm) {
      body.target.rotateY = home.rotateY + FULL_TURN * Math.sign(sidewaysSpeed);
    }
    options.onRelease();
    if (isTap) options.onTap();
  }

  element.addEventListener("pointerdown", handleDown);
  element.addEventListener("pointermove", handleMove);
  element.addEventListener("pointerup", handleUp);
  element.addEventListener("pointercancel", handleUp);
  return () => {
    element.removeEventListener("pointerdown", handleDown);
    element.removeEventListener("pointermove", handleMove);
    element.removeEventListener("pointerup", handleUp);
    element.removeEventListener("pointercancel", handleUp);
  };
}
