// Tests for how a card moves, settles and stays on the screen.
import { describe, it, expect, vi } from "vitest";
import { CardBody, FACE_DOWN } from "./card-body";
import { toSpring } from "./motion";

const FRAME_SECONDS = 1 / 60;
const ROOM = { x: 100, y: 200 };

function run(body: CardBody, seconds: number, onFrame?: () => void) {
  for (let t = 0; t < seconds; t += FRAME_SECONDS) {
    body.step(FRAME_SECONDS, ROOM, false);
    onFrame?.();
  }
}

describe("CardBody", () => {
  it("comes to rest exactly on its target", () => {
    const body = new CardBody();
    body.moveTo({ x: 80, scale: 0.5 }, toSpring("zoom", false));
    run(body, 3);
    expect(body.pose).toMatchObject({ x: 80, scale: 0.5 });
  });

  it("reports arrival only once it has stopped", async () => {
    const body = new CardBody();
    const onArrive = vi.fn();
    const arrival = body.moveTo({ x: 80 }, toSpring("zoom", false)).then(onArrive);
    run(body, 0.2);
    await Promise.resolve();
    expect(onArrive).not.toHaveBeenCalled();
    run(body, 3);
    await arrival;
    expect(onArrive).toHaveBeenCalledOnce();
  });

  it("stays on the screen however hard it is thrown", () => {
    const body = new CardBody();
    body.moveTo({ x: 0 }, toSpring("home", false));
    body.isThrown = true;
    body.push({ x: 2600, y: -2600 });
    let furthest = 0;
    run(body, 3, () => { furthest = Math.max(furthest, Math.abs(body.pose.x) / ROOM.x, Math.abs(body.pose.y) / ROOM.y); });
    expect(furthest).toBeLessThanOrEqual(1);
  });

  it("stays on the screen while it is held", () => {
    const body = new CardBody();
    body.hold = { grip: [0, 0], pull: [0, 0] };
    body.moveTo({ x: 5000 });
    run(body, 2);
    expect(body.pose.x).toBe(ROOM.x);
  });

  it("leans while it is held", () => {
    const body = new CardBody();
    body.hold = { grip: [0.5, 0], pull: [60, 0] };
    body.moveTo({ x: 60 });
    run(body, 0.5);
    expect(body.pose.rotateY).toBeGreaterThan(5);
  });

  it("keeps still while it is held in calm motion", () => {
    const body = new CardBody();
    body.hold = { grip: [0.5, 0], pull: [60, 0] };
    body.moveTo({ x: 60 });
    for (let i = 0; i < 30; i++) body.step(FRAME_SECONDS, ROOM, true);
    expect(body.pose.rotateY).toBe(0);
  });

  it("ends a full spin facing the same way", () => {
    const body = new CardBody();
    body.moveTo({ rotateY: 360 }, toSpring("home", false));
    run(body, 4);
    expect(body.target.rotateY).toBe(0);
  });

  it("knows when its back is showing", () => {
    expect(new CardBody({ rotateY: FACE_DOWN }).isFaceDown).toBe(true);
  });
});
