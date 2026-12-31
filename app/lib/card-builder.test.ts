// Checks what a car card shows by default: its stats, its location and no filler.
import { readFileSync } from "fs";
import path from "path";
import vm from "vm";
import { describe, expect, it } from "vitest";

type Stat = [id: string, label: string, value: string, shown: number];
interface Card {
  title: { text: string; home: string };
  quote: { on: boolean };
  time: { on: boolean };
  foot: { right: string };
  stats: { items: Stat[] };
}
interface Maker {
  n: string;
  car: Record<string, string>;
}
interface Builder {
  MAKERS: Maker[];
  AGPRE: { maker: (maker: Maker, edition?: string) => Card; blankStats: (items: Stat[]) => Stat[] };
  AGS: { unpack: (settings: unknown) => Card };
}

const FOLDER = path.resolve(__dirname, "../../public/admin/card-builder");
const SCRIPTS = ["lib", "makers", "fonts", "patterns", "frames", "schema", "render", "presets"];

// The editor's scripts share globals, so they run together the way the page loads them.
function loadBuilder(): Builder {
  const source = SCRIPTS.map((name) => readFileSync(path.join(FOLDER, `${name}.js`), "utf8")).join("\n");
  return vm.runInNewContext(`${source}\n;({ MAKERS, AGPRE, AGS })`, { console }) as Builder;
}

const { MAKERS, AGPRE, AGS } = loadBuilder();
const SIX = ["power", "torque", "top", "zs", "weight", "length"];
const shownIds = (card: Card) => Array.from(card.stats.items.filter((item) => item[3]), (item) => item[0]);

describe("car cards", () => {
  it("shows the same six stats for every maker", () => {
    for (const maker of MAKERS) expect(shownIds(AGPRE.maker(maker)), maker.n).toEqual(SIX);
  });

  it("keeps the maker's own figures", () => {
    const abarth = MAKERS.find((maker) => maker.n === "Abarth")!;
    const power = AGPRE.maker(abarth).stats.items.find((item) => item[0] === "power")!;
    expect(power[2]).toBe(abarth.car.power);
  });

  it("leaves out the photo credit, fact and timeline", () => {
    for (const maker of MAKERS) {
      const card = AGPRE.maker(maker);
      expect(card.foot.right, maker.n).toBe("");
      expect(card.quote.on, maker.n).toBe(false);
      expect(card.time.on, maker.n).toBe(false);
    }
  });

  it("drops a photo credit saved on an older card", () => {
    expect(AGS.unpack({ foot: { right: "PHOTO: SOMEONE" } }).foot.right).toBe("");
    expect(AGS.unpack({ foot: { right: "Series 1" } }).foot.right).toBe("Series 1");
  });

  it("puts Acura in Japan", () => {
    const acura = MAKERS.find((maker) => maker.n === "Acura")!;
    expect(AGPRE.maker(acura).title.home).toBe("Tokyo · Japan");
  });

  it("clears the last car's figures but keeps which stats are shown", () => {
    const items: Stat[] = [["power", "Power", "178 hp", 1], ["gear", "Gearbox", "6", 0]];
    expect(AGPRE.blankStats(items)).toEqual([["power", "Power", "", 1], ["gear", "Gearbox", "", 0]]);
    expect(items[0][2]).toBe("178 hp");
  });
});
