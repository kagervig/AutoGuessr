// Tests for reading the car stats files, ranking the stats, and working out what an import would change.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BATTLE_STATS } from "@/app/lib/battle-stats";
import { planImport, rankValues, readCarStats, toCarKey, type SavedCar, type SavedVehicle } from "@/scripts/lib/car-stats";

const STATS_HEADER =
  "make,model,year,trim,stats_version,power_hp,top_speed_kmh,zero_to_100_s,kerb_weight_kg,engine_cc,market_value_usd,number_built,vehicle_ids";
const RARITY_HEADER = "make,model,year,trim,card_rarity";
const PUMA = "Ford,Puma,2020,,1.0,123,191,9.7,1280,999,18000,900000,puma-1 puma-2";
const LEAF = "Nissan,Leaf,2018,,40 kWh,148,144,7.9,1580,0,14000,650000,leaf-1";
const DYANE = "Citroën,2CV,1960,,425,12,85,999,510,425,15000,5000000,2cv-1";

function read(...rows: string[]) {
  const rarities = rows.map((row) => [...row.split(",").slice(0, 4), "common"].join(","));
  return readCarStats([STATS_HEADER, ...rows].join("\n"), [RARITY_HEADER, ...rarities].join("\n"));
}

function makeVehicle(id: string, changes: Partial<SavedVehicle> = {}): SavedVehicle {
  return { id, make: "Ford", model: "Puma", year: 2020, trim: null, carStatsId: null, hasActivePhoto: true, ...changes };
}

describe("toCarKey", () => {
  it("ignores capitals, accents, spaces and punctuation", () => {
    expect(toCarKey({ make: "CITROËN", model: "C-HR 2", year: 2018, trim: " Sti" })).toBe("citroen|chr2|2018|sti");
  });

  it("treats a missing trim as an empty one", () => {
    expect(toCarKey({ make: "Ford", model: "Puma", year: 2020, trim: null })).toBe("ford|puma|2020|");
  });
});

describe("rankValues", () => {
  it("puts tied values at the middle of the places they share", () => {
    expect(rankValues([10, 20, 20, 30])).toEqual([0.125, 0.5, 0.5, 0.875]);
  });

  it("rounds to six places, because Prisma saves longer decimals inexactly", () => {
    expect(rankValues([1, 2, 3])).toEqual([0.166667, 0.5, 0.833333]);
  });
});

describe("readCarStats", () => {
  it("reads a car's stats", () => {
    expect(read(PUMA).cars[0]).toMatchObject({
      key: "ford|puma|2020|", version: "1.0", powerHp: 123, topSpeedKmh: 191, zeroTo100: 9.7, weightKg: 1280,
      engineCc: 999, marketValueUsd: 18000, numberBuilt: 900000, cardRarity: "common", vehicleIds: ["puma-1", "puma-2"],
    });
  });

  it("reads files that start with a byte order mark", () => {
    const { cars } = readCarStats(`\uFEFF${STATS_HEADER}\n${PUMA}`, `\uFEFF${RARITY_HEADER}\nFord,Puma,2020,,rare`);
    expect(cars[0].cardRarity).toBe("rare");
  });

  it("ranks an electric car's engine below every other", () => {
    const { cars } = read(PUMA, LEAF);
    expect(cars[1].ranks[BATTLE_STATS.indexOf("engineCc")]).toBe(0.25);
  });

  it("ranks a car that can't reach 100 km/h as the slowest to get there", () => {
    const { cars } = read(PUMA, DYANE);
    expect(cars[1].ranks[BATTLE_STATS.indexOf("zeroTo100")]).toBe(0.75);
  });

  it("joins one car spelled two ways, keeping the first row's numbers", () => {
    const { cars } = read("Ram,1500,2015,,V8,395,180,7,2380,5654,18000,3300000,a", "RAM,1500,2015,,V8,390,180,7,2380,5654,18000,3300000,b c");
    expect(cars.map(({ powerHp, vehicleIds }) => ({ powerHp, vehicleIds }))).toEqual([{ powerHp: 395, vehicleIds: ["a", "b", "c"] }]);
  });

  it("leaves out a car with a stat missing", () => {
    expect(read(PUMA, LEAF.replace(",148,", ",,"))).toMatchObject({
      cars: [{ key: "ford|puma|2020|" }], incomplete: ["2018 Nissan Leaf"],
    });
  });

  it("leaves out a car with no card rarity", () => {
    expect(readCarStats(`${STATS_HEADER}\n${PUMA}`, RARITY_HEADER)).toEqual({ cars: [], incomplete: ["2020 Ford Puma"] });
  });

  it("refuses a rarity it doesn't know", () => {
    expect(() => readCarStats(`${STATS_HEADER}\n${PUMA}`, `${RARITY_HEADER}\nFord,Puma,2020,,epic`)).toThrow("epic");
  });
});

describe("the files in prisma/data", () => {
  const files = ["car-stats", "card-rarity"].map((name) => readFileSync(`prisma/data/${name}.csv`, "utf8"));
  const { cars, incomplete } = readCarStats(files[0], files[1]);

  it("hold 1,738 different cars", () => {
    expect(cars).toHaveLength(1738);
  });

  it("have every stat for every car", () => {
    expect(incomplete).toEqual([]);
  });

  it("list each vehicle once", () => {
    const ids = cars.flatMap(({ vehicleIds }) => vehicleIds);
    expect([ids.length, new Set(ids).size]).toEqual([2527, 2527]);
  });
});

describe("planImport", () => {
  const { cars } = read(PUMA);
  const saved: SavedCar = { ...cars[0], id: "stats-1" };

  it("adds a car that isn't saved yet", () => {
    expect(planImport(cars, [], []).added).toEqual(cars);
  });

  it("links each vehicle in the file to its car", () => {
    expect(planImport(cars, [makeVehicle("puma-1"), makeVehicle("puma-2")], []).links).toEqual([
      { vehicleId: "puma-1", key: "ford|puma|2020|" }, { vehicleId: "puma-2", key: "ford|puma|2020|" },
    ]);
  });

  it("changes nothing the second time", () => {
    const vehicles = ["puma-1", "puma-2"].map((id) => makeVehicle(id, { carStatsId: "stats-1" }));
    expect(planImport(cars, vehicles, [saved])).toEqual({
      added: [], changed: [], links: [], matched: 2, missingIds: [], withoutStats: [], renamed: [], notInFile: [],
    });
  });

  it("updates a car whose numbers are different", () => {
    expect(planImport(cars, [], [{ ...saved, powerHp: 100 }]).changed).toEqual(cars);
  });

  it("reports vehicles that no longer exist", () => {
    expect(planImport(cars, [makeVehicle("puma-1")], []).missingIds).toEqual(["puma-2"]);
  });

  it("reports a vehicle with a photo but no stats", () => {
    expect(planImport(cars, [makeVehicle("other")], []).withoutStats).toEqual(["2020 Ford Puma (other)"]);
  });

  it("doesn't report a vehicle with no photo and no stats", () => {
    expect(planImport(cars, [makeVehicle("other", { hasActivePhoto: false })], []).withoutStats).toEqual([]);
  });

  it("reports a vehicle that is now a different car", () => {
    expect(planImport(cars, [makeVehicle("puma-1", { model: "Kuga" })], []).renamed).toEqual([
      "2020 Ford Kuga (puma-1), stats are for ford|puma|2020|",
    ]);
  });

  it("reports saved cars that have left the file", () => {
    expect(planImport([], [], [saved]).notInFile).toEqual(["ford|puma|2020|"]);
  });
});
