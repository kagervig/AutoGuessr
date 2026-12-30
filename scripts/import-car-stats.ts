/**
 * Saves each car's stats, their ranks and its card rarity from prisma/data, and links them to vehicles.
 *
 * Usage:
 *   npx tsx scripts/import-car-stats.ts           # dry run: shows what would change
 *   npx tsx scripts/import-car-stats.ts --apply   # saves the changes
 *
 * Uses the database in .env.local, never .env. For another one, put DATABASE_URL="..." before the command.
 */
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "dotenv";
import { PrismaClient, type Prisma } from "../app/generated/prisma/client";
import { planImport, readCarStats, type CarStatsValues, type FileCar, type ImportPlan } from "./lib/car-stats";

const STATS_FILE = "prisma/data/car-stats.csv";
const RARITY_FILE = "prisma/data/card-rarity.csv";
const TIMEOUT_MS = 60_000;

async function main(): Promise<void> {
  const connectionString = getDatabaseUrl();
  const shouldApply = process.argv.includes("--apply");
  console.log(`Database: ${new URL(connectionString).host}`);

  const { cars, incomplete } = readCarStats(readFileSync(STATS_FILE, "utf8"), readFileSync(RARITY_FILE, "utf8"));
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await prisma.$transaction(async (tx) => {
      const plan = await loadPlan(tx, cars);
      report(cars, incomplete, plan);
      if (shouldApply) await savePlan(tx, plan);
    }, { timeout: TIMEOUT_MS });
  } finally {
    await prisma.$disconnect();
  }
  console.log(shouldApply ? "\nSaved." : "\nDry run: nothing was changed. Run again with --apply to save.");
}

function getDatabaseUrl(): string {
  if (!process.env.DATABASE_URL) config({ path: ".env.local", quiet: true });
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in .env.local, or before the command");
  return process.env.DATABASE_URL;
}

async function loadPlan(tx: Prisma.TransactionClient, cars: FileCar[]): Promise<ImportPlan> {
  const vehicles = await tx.vehicle.findMany({
    select: {
      id: true, make: true, model: true, year: true, trim: true, carStatsId: true,
      images: { where: { isActive: true }, select: { id: true }, take: 1 },
    },
  });
  const savedCars = await tx.carStats.findMany();
  return planImport(cars, vehicles.map(({ images, ...vehicle }) => ({ ...vehicle, hasActivePhoto: images.length > 0 })), savedCars);
}

async function savePlan(tx: Prisma.TransactionClient, { added, changed, links }: ImportPlan): Promise<void> {
  await tx.carStats.createMany({ data: added.map(toRow) });
  // One statement each, because a new car moves every other car's ranks and a query per car is slow over the internet.
  await tx.$executeRaw`
    UPDATE "CarStats" c SET
      version = r.version, "powerHp" = r."powerHp", "topSpeedKmh" = r."topSpeedKmh", "zeroTo100" = r."zeroTo100",
      "weightKg" = r."weightKg", "engineCc" = r."engineCc", "marketValueUsd" = r."marketValueUsd",
      "numberBuilt" = r."numberBuilt", ranks = r.ranks, "cardRarity" = r."cardRarity", "updatedAt" = now()
    FROM jsonb_to_recordset(${JSON.stringify(changed.map(toRow))}::jsonb) AS r(
      key text, version text, "powerHp" int, "topSpeedKmh" int, "zeroTo100" float8, "weightKg" int, "engineCc" int,
      "marketValueUsd" int, "numberBuilt" int, ranks float8[], "cardRarity" "Rarity"
    )
    WHERE c.key = r.key`;
  await tx.$executeRaw`
    UPDATE "Vehicle" v SET "carStatsId" = c.id
    FROM jsonb_to_recordset(${JSON.stringify(links)}::jsonb) AS l("vehicleId" text, key text)
    JOIN "CarStats" c ON c.key = l.key
    WHERE v.id = l."vehicleId"`;
}

function toRow(car: FileCar): Prisma.CarStatsCreateManyInput {
  const row: Partial<FileCar> & CarStatsValues = { ...car };
  delete row.vehicleIds;
  return row;
}

function report(cars: FileCar[], incomplete: string[], plan: ImportPlan): void {
  console.log(`Cars in the file: ${cars.length}`);
  console.log(`  to add: ${plan.added.length}, to update: ${plan.changed.length}`);
  console.log(`Vehicles with stats: ${plan.matched}, to link: ${plan.links.length}`);
  console.log(`Vehicle ids in the file that no longer exist: ${plan.missingIds.length}`);
  reportList("Cars left out because a stat or their card rarity is missing", incomplete);
  reportList("Vehicles with an active photo but no stats, so no card", plan.withoutStats);
  reportList("Vehicles renamed since the file was made, so check their stats", plan.renamed);
  reportList("Saved cars that are no longer in the file, left as they are", plan.notInFile);
}

function reportList(title: string, lines: string[]): void {
  console.log(`${title}: ${lines.length}`);
  for (const line of lines) console.log(`  ${line}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
