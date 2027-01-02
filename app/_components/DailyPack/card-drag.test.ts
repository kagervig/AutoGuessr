// @vitest-environment happy-dom
// Tests for carrying, pinching, tapping and letting go of a card.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CardBody, toPose } from "./card-body";
import { attachDrag } from "./card-drag";

const HOME = toPose({ y: -40 });
const ROOM = { x: 100, y: 200 };

let element: HTMLElement;
let body: CardBody;
let isDraggable: boolean;
const onTap = vi.fn();
const onRelease = vi.fn();

function point(type: string, x: number, y: number, pointerId = 1) {
  element.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId }));
}

beforeEach(() => {
  vi.clearAllMocks();
  isDraggable = true;
  element = document.createElement("div");
  body = new CardBody(HOME);
  attachDrag(element, body, {
    isCalm: false,
    canDrag: () => isDraggable,
    getHome: () => HOME,
    getRoom: () => ROOM,
    onMove: vi.fn(),
    onPickUp: vi.fn(),
    onTap,
    onRelease,
  });
});

describe("attachDrag", () => {
  it("carries the card with the finger", () => {
    point("pointerdown", 0, 0);
    point("pointermove", 30, 20);
    expect(body.target).toMatchObject({ x: 30, y: -20 });
  });

  it("stops the card short of the edge of the screen", () => {
    point("pointerdown", 0, 0);
    point("pointermove", 5000, 0);
    expect(body.target.x).toBeLessThanOrEqual(ROOM.x);
  });

  it("sends the card home when it is let go", () => {
    point("pointerdown", 0, 0);
    point("pointermove", 60, 60);
    point("pointerup", 60, 60);
    expect(body.target).toEqual(HOME);
  });

  it("does not count a drag as a tap", () => {
    point("pointerdown", 0, 0);
    point("pointermove", 60, 60);
    point("pointerup", 60, 60);
    expect(onTap).not.toHaveBeenCalled();
  });

  it("reports a tap", () => {
    point("pointerdown", 0, 0);
    point("pointerup", 1, 1);
    expect(onTap).toHaveBeenCalledOnce();
  });

  it("does not count an interrupted touch as a tap", () => {
    point("pointerdown", 0, 0);
    point("pointercancel", 0, 0);
    expect(onTap).not.toHaveBeenCalled();
  });

  it("grows the card when two fingers spread", () => {
    point("pointerdown", 0, 0, 1);
    point("pointerdown", 100, 0, 2);
    point("pointermove", 120, 0, 2);
    expect(body.target.scale).toBeCloseTo(1.2);
  });

  it("keeps hold until the last finger lifts", () => {
    point("pointerdown", 0, 0, 1);
    point("pointerdown", 100, 0, 2);
    point("pointerup", 100, 0, 2);
    expect(onRelease).not.toHaveBeenCalled();
  });

  it("ignores a card that can't be moved yet", () => {
    isDraggable = false;
    point("pointerdown", 0, 0);
    point("pointermove", 60, 0);
    expect(body.target).toEqual(HOME);
  });

  it("leaves the card alone once the game has taken it back", () => {
    point("pointerdown", 0, 0);
    body.hold = null;
    point("pointerup", 0, 0);
    expect(onRelease).not.toHaveBeenCalled();
  });
});
