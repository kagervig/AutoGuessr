// Tests for POST /api/admin/duplicates/vehicles keeping the car stats that make cards visible.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/lib/prisma", () => {
  const many = () => ({ updateMany: vi.fn(), findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn(), deleteMany: vi.fn() });
  const prisma = {
    vehicle: { findMany: vi.fn(), updateMany: vi.fn(), delete: vi.fn() },
    image: many(), vehicleCategory: many(), vehicleAlias: many(), guess: many(),
    playerCard: many(), featuredVehicleOfDay: many(), vehicleTrivia: many(),
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((run: (tx: typeof prisma) => unknown) => run(prisma));
  return { prisma };
});

import { prisma } from "@/app/lib/prisma";
import { POST } from "./route";

const vehicle = (id: string, images: number, carStatsId: string | null) =>
  ({ id, make: "Fiat", model: "Panda", carStatsId, _count: { images } });

beforeEach(() => vi.clearAllMocks());

describe("POST /api/admin/duplicates/vehicles", () => {
  it("gives the kept vehicle the duplicate's car stats when it has none", async () => {
    vi.mocked(prisma.vehicle.findMany).mockResolvedValue([vehicle("keep", 2, null), vehicle("dup", 1, "stats-1")] as never);
    await POST();
    expect(prisma.vehicle.updateMany).toHaveBeenCalledWith({
      where: { id: "keep", carStatsId: null },
      data: { carStatsId: "stats-1" },
    });
  });

  it("leaves the stats alone when the duplicate has none", async () => {
    vi.mocked(prisma.vehicle.findMany).mockResolvedValue([vehicle("keep", 2, "stats-1"), vehicle("dup", 1, null)] as never);
    await POST();
    expect(prisma.vehicle.updateMany).not.toHaveBeenCalled();
  });
});
