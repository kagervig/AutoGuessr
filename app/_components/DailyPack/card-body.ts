// One card as a weight on springs: where it is, where it is heading, and how a finger pulls it.
import { clamp } from "./motion";
import type { Spring } from "./motion";

/** Position from the middle of the table in pixels, size, and turns in degrees. */
export interface Pose {
  x: number;
  y: number;
  scale: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
}

/** How far from the middle of the table a card's own middle may go. */
export interface Room {
  x: number;
  y: number;
}

interface Hold {
  /** Where on the card the finger is, from -0.5 to 0.5 each way. */
  grip: [number, number];
  /** How far the finger has pulled the card from where it was. */
  pull: [number, number];
}

const POSE_KEYS = ["x", "y", "scale", "rotateX", "rotateY", "rotateZ"] as const;
const REST_DISTANCE: Pose = { x: 1.2, y: 1.2, scale: 0.004, rotateX: 0.6, rotateY: 0.6, rotateZ: 0.4 };
const REST_SPEED_FACTOR = 12;
const HELD_POSITION_SPRING: Spring = { stiffness: 620, damping: 40 };
const HELD_TURN_SPRING: Spring = { stiffness: 210, damping: 20 };
const SMALL_CARD_LEAN = 0.55;
const EDGE_BOUNCE = -0.3;
const STEPS_PER_FRAME = 2;
const FULL_TURN = 360;
const TO_RADIANS = Math.PI / 180;

export const FACE_UP = 0;
export const FACE_DOWN = 180;

export function toPose(pose: Partial<Pose> = {}): Pose {
  return { x: 0, y: 0, scale: 1, rotateX: 0, rotateY: 0, rotateZ: 0, ...pose };
}

export class CardBody {
  pose: Pose;
  target: Pose;
  velocity: Pose = toPose({ scale: 0 });
  spring: Spring = { stiffness: 170, damping: 22 };
  hold: Hold | null = null;
  /** Let go by the player and on its way home, so it bounces off the edges of the screen. */
  isThrown = false;
  /** Zoomed to full screen, where it leans further. */
  isLarge = false;
  isResting = true;
  private arrivals: (() => void)[] = [];

  constructor(pose: Partial<Pose> = {}) {
    this.pose = toPose(pose);
    this.target = { ...this.pose };
  }

  /** Heads for a pose. Resolves once the card has come to rest, even if it was sent elsewhere meanwhile. */
  moveTo(pose: Partial<Pose>, spring?: Spring): Promise<void> {
    this.isThrown = false;
    if (spring) this.spring = spring;
    Object.assign(this.target, pose);
    this.isResting = false;
    return new Promise((resolve) => this.arrivals.push(resolve));
  }

  jumpTo(pose: Partial<Pose>) {
    Object.assign(this.target, pose);
    this.pose = { ...this.target };
    this.velocity = toPose({ scale: 0 });
    this.rest();
  }

  push(velocity: Partial<Pose>) {
    for (const key of POSE_KEYS) this.velocity[key] += velocity[key] ?? 0;
    this.isResting = false;
  }

  get isFaceDown(): boolean {
    return Math.cos(this.pose.rotateY * TO_RADIANS) * Math.cos(this.pose.rotateX * TO_RADIANS) < 0;
  }

  step(seconds: number, room: Room, isCalm: boolean) {
    if (this.isResting) return;
    const aim = this.hold && !isCalm ? this.leanInto(this.hold) : this.target;
    const stepSeconds = seconds / STEPS_PER_FRAME;
    for (let i = 0; i < STEPS_PER_FRAME; i++) {
      for (const key of POSE_KEYS) {
        const { stiffness, damping } = this.springFor(key);
        const pull = stiffness * (aim[key] - this.pose[key]) - damping * this.velocity[key];
        this.velocity[key] += pull * stepSeconds;
        this.pose[key] += this.velocity[key] * stepSeconds;
      }
      if (this.isThrown || this.hold) this.stayInside(room);
    }
    if (!this.hold && this.hasArrived()) this.rest();
  }

  private springFor(key: keyof Pose): Spring {
    if (!this.hold) return this.spring;
    return key === "x" || key === "y" ? HELD_POSITION_SPRING : HELD_TURN_SPRING;
  }

  // A held card leans into its movement, hangs from the point that is held, and turns further the further it is pulled.
  private leanInto({ grip, pull }: Hold): Pose {
    const { target, velocity } = this;
    const amount = this.isLarge ? 1 : SMALL_CARD_LEAN;
    return {
      ...target,
      rotateX: target.rotateX + clamp(-velocity.y * 0.016 - pull[1] * 0.13 * amount - grip[1] * 16, -46, 46),
      rotateY: target.rotateY + clamp(velocity.x * 0.018 + pull[0] * 0.2 * amount + grip[0] * 20, -58, 58),
      rotateZ: target.rotateZ + clamp(-velocity.x * grip[1] * 0.03 + velocity.y * grip[0] * 0.02, -24, 24),
    };
  }

  private stayInside(room: Room) {
    for (const key of ["x", "y"] as const) {
      if (Math.abs(this.pose[key]) <= room[key]) continue;
      this.pose[key] = Math.sign(this.pose[key]) * room[key];
      if (this.velocity[key] * this.pose[key] > 0) this.velocity[key] *= EDGE_BOUNCE;
    }
  }

  private hasArrived(): boolean {
    return POSE_KEYS.every(
      (key) =>
        Math.abs(this.target[key] - this.pose[key]) <= REST_DISTANCE[key] &&
        Math.abs(this.velocity[key]) <= REST_DISTANCE[key] * REST_SPEED_FACTOR,
    );
  }

  private rest() {
    this.pose = { ...this.target };
    // A flicked card ends a whole turn further round; the same pose without the extra turn looks identical.
    this.pose.rotateY %= FULL_TURN;
    this.target.rotateY = this.pose.rotateY;
    this.velocity = toPose({ scale: 0 });
    this.isResting = true;
    this.isThrown = false;
    const arrivals = this.arrivals;
    this.arrivals = [];
    arrivals.forEach((resolve) => resolve());
  }
}
