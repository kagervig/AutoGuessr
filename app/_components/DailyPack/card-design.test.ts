// Tests for turning an answered car into a card design, using the real card engine.
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { beforeAll, describe, expect, it } from "vitest";
import { createCardDesign } from "./card-design";
import { ENGINE_SCRIPTS } from "./card-engine";
import type { CardEngine } from "./card-engine";

const SUPRA = { make: "Toyota", model: "Supra", year: 1993, countryOfOrigin: "Japan", rarity: "rare" } as const;
const POSITION = { cardNumber: 3, cardCount: 10 };

let engine: CardEngine;

beforeAll(() => {
  const context = createContext({ window: {} });
  const code = ENGINE_SCRIPTS.map((name) => readFileSync(`public/card-engine/${name}.js`, "utf8")).join("\n");
  runInContext(code, context);
  engine = (context.window as { CardEngine: CardEngine }).CardEngine;
});

describe("createCardDesign", () => {
  it("shows the model and year of the car in the photo", () => {
    expect(createCardDesign(engine, SUPRA, POSITION)?.title).toMatchObject({ text: "Supra", year: "1993" });
  });

  it("leaves out the stats, which belong to another car", () => {
    expect(createCardDesign(engine, SUPRA, POSITION)?.stats.on).toBe(false);
  });

  it.each([["common", 1], ["uncommon", 2], ["rare", 3], ["ultra_rare", 4]] as const)("marks a %s car with %d of 4", (rarity, n) => {
    expect(createCardDesign(engine, { ...SUPRA, rarity }, POSITION)?.rare).toMatchObject({ n, of: 4 });
  });

  it("numbers the card by its place in the pack, without a photo credit", () => {
    expect(createCardDesign(engine, SUPRA, POSITION)?.foot).toMatchObject({ no: "3/10", right: "" });
  });

  it.each([["Mini", "MINI"], ["Smart", "smart"], ["Citroen", "Citroën"]])("finds the design for %s", (make, maker) => {
    expect(createCardDesign(engine, { ...SUPRA, make }, POSITION)?.maker).toBe(maker);
  });

  it("has no design for a make the engine doesn't know", () => {
    expect(createCardDesign(engine, { ...SUPRA, make: "Nobody Motors" }, POSITION)).toBeNull();
  });

  it("can be drawn at the shape of the pack's cards", () => {
    const design = createCardDesign(engine, SUPRA, POSITION)!;
    const { W, H } = engine.builder.build(design, { photo: { href: "car.jpg", w: 850, h: 570 } });
    expect(H / W).toBeCloseTo(1.4);
  });
});
