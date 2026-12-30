// Reads the car stats files, ranks the stats, and works out what an import has to change.
import { parse } from "csv-parse/sync";
import { BATTLE_STATS, type BattleStatKey } from "../../app/lib/battle-stats";
import { RARITIES } from "../../app/lib/constants";

type CardRarity = (typeof RARITIES)[number];
type StatValues = Record<BattleStatKey, number>;
type CsvRow = Record<string, string>;

interface CarName {
  make: string;
  model: string;
  year: number | string;
  trim: string | null;
}

export interface CarStatsValues extends StatValues {
  key: string;
  version: string;
  /** Where each stat ranks among all the cars, 0 to 1, in the order of BATTLE_STATS. */
  ranks: number[];
  cardRarity: CardRarity;
}

export interface FileCar extends CarStatsValues {
  vehicleIds: string[];
}

export interface SavedCar extends CarStatsValues {
  id: string;
}

export interface SavedVehicle extends CarName {
  id: string;
  carStatsId: string | null;
  hasActivePhoto: boolean;
}

export interface ImportPlan {
  added: FileCar[];
  changed: FileCar[];
  links: { vehicleId: string; key: string }[];
  /** Vehicles that have stats, whether or not they had them before. */
  matched: number;
  missingIds: string[];
  withoutStats: string[];
  renamed: string[];
  notInFile: string[];
}

const STAT_COLUMNS: Record<BattleStatKey, string> = {
  powerHp: "power_hp",
  topSpeedKmh: "top_speed_kmh",
  zeroTo100: "zero_to_100_s",
  weightKg: "kerb_weight_kg",
  engineCc: "engine_cc",
  marketValueUsd: "market_value_usd",
  numberBuilt: "number_built",
};

// Prisma can lose the last digits of a longer decimal, and the next import would then see a change.
const RANK_DECIMALS = 6;

/** The same for every spelling of a car, such as "RAM 1500" and "Ram 1500". */
export function toCarKey({ make, model, year, trim }: CarName): string {
  return [make, model, String(year), trim ?? ""].map(simplify).join("|");
}

function simplify(text: string): string {
  return text.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function describeCar({ make, model, year, trim }: CarName): string {
  return [year, make, model, trim].filter(Boolean).join(" ");
}

/** Tied values share the middle of the places they take up. */
export function rankValues(values: number[]): number[] {
  const places = new Map<number, { below: number; count: number }>();
  [...values].sort((a, b) => a - b).forEach((value, i) => {
    const place = places.get(value);
    if (place) place.count += 1;
    else places.set(value, { below: i, count: 1 });
  });
  return values.map((value) => {
    const { below, count } = places.get(value)!;
    return Number(((below + count / 2) / values.length).toFixed(RANK_DECIMALS));
  });
}

/** Only cars with every stat and a card rarity are returned, because a card needs them all. */
export function readCarStats(statsCsv: string, rarityCsv: string): { cars: FileCar[]; incomplete: string[] } {
  const rarityByKey = new Map<string, CardRarity>();
  for (const row of parseCsv(rarityCsv)) {
    const key = toCarKey(toCarName(row));
    if (!rarityByKey.has(key)) rarityByKey.set(key, toRarity(row.card_rarity));
  }

  const carByKey = new Map<string, Omit<FileCar, "ranks">>();
  const incomplete: string[] = [];
  for (const row of parseCsv(statsCsv)) {
    const name = toCarName(row);
    const key = toCarKey(name);
    const vehicleIds = row.vehicle_ids.split(/\s+/).filter(Boolean);
    const known = carByKey.get(key);
    if (known) {
      known.vehicleIds.push(...vehicleIds);
      continue;
    }
    const stats = readStats(row);
    const cardRarity = rarityByKey.get(key);
    if (stats && cardRarity) carByKey.set(key, { key, version: row.stats_version, ...stats, cardRarity, vehicleIds });
    else incomplete.push(describeCar(name));
  }
  return { cars: addRanks([...carByKey.values()]), incomplete };
}

function parseCsv(csv: string): CsvRow[] {
  return parse(csv, { bom: true, columns: true, skip_empty_lines: true, trim: true });
}

function toCarName({ make, model, year, trim }: CsvRow): CarName {
  return { make, model, year, trim: trim || null };
}

function toRarity(text: string): CardRarity {
  const rarity = RARITIES.find((known) => known === text);
  if (!rarity) throw new Error(`Unknown card rarity "${text}"`);
  return rarity;
}

function readStats(row: CsvRow): StatValues | null {
  const stats = BATTLE_STATS.map((stat) => [stat, row[STAT_COLUMNS[stat]]] as const);
  if (stats.some(([, text]) => !text || !Number.isFinite(Number(text)))) return null;
  return Object.fromEntries(stats.map(([stat, text]) => [stat, Number(text)])) as StatValues;
}

function addRanks(cars: Omit<FileCar, "ranks">[]): FileCar[] {
  const ranksByStat = BATTLE_STATS.map((stat) => rankValues(cars.map((car) => car[stat])));
  return cars.map((car, i) => ({ ...car, ranks: ranksByStat.map((ranks) => ranks[i]) }));
}

export function planImport(cars: FileCar[], vehicles: SavedVehicle[], savedCars: SavedCar[]): ImportPlan {
  const savedByKey = new Map(savedCars.map((car) => [car.key, car]));
  const carByVehicleId = new Map(cars.flatMap((car) => car.vehicleIds.map((id) => [id, car] as const)));
  const existingIds = new Set(vehicles.map(({ id }) => id));
  const fileKeys = new Set(cars.map(({ key }) => key));
  const matched = vehicles.flatMap((vehicle) => {
    const car = carByVehicleId.get(vehicle.id);
    return car ? [{ vehicle, car }] : [];
  });

  return {
    added: cars.filter(({ key }) => !savedByKey.has(key)),
    changed: cars.filter((car) => {
      const saved = savedByKey.get(car.key);
      return saved && !isSame(car, saved);
    }),
    links: matched
      .filter(({ vehicle, car }) => !vehicle.carStatsId || vehicle.carStatsId !== savedByKey.get(car.key)?.id)
      .map(({ vehicle, car }) => ({ vehicleId: vehicle.id, key: car.key })),
    matched: matched.length,
    missingIds: [...carByVehicleId.keys()].filter((id) => !existingIds.has(id)),
    withoutStats: vehicles
      .filter(({ id, hasActivePhoto }) => hasActivePhoto && !carByVehicleId.has(id))
      .map((vehicle) => `${describeCar(vehicle)} (${vehicle.id})`),
    renamed: matched
      .filter(({ vehicle, car }) => toCarKey(vehicle) !== car.key)
      .map(({ vehicle, car }) => `${describeCar(vehicle)} (${vehicle.id}), stats are for ${car.key}`),
    notInFile: savedCars.filter(({ key }) => !fileKeys.has(key)).map(({ key }) => key),
  };
}

function isSame(car: CarStatsValues, saved: CarStatsValues): boolean {
  return car.version === saved.version
    && car.cardRarity === saved.cardRarity
    && BATTLE_STATS.every((stat, i) => car[stat] === saved[stat] && car.ranks[i] === saved.ranks[i]);
}
