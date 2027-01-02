// Tests for the admin API that changes Hardcore reveal settings.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({ prisma: { revealSettings: { upsert: vi.fn() } } }));

import { PATCH } from "@/app/api/admin/reveals/route";
import { prisma } from "@/app/lib/prisma";
import { getRevealType } from "@/app/lib/reveal-types";

const SETTINGS = { ...getRevealType("tiles").defaults, every: 7 };

function save(body: object) {
  return PATCH(new NextRequest("http://localhost/api/admin/reveals", { method: "PATCH", body: JSON.stringify(body) }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/admin/reveals", () => {
  it("should save valid settings", async () => {
    await save({ type: "tiles", settings: SETTINGS });
    expect(prisma.revealSettings.upsert).toHaveBeenCalledWith({
      where: { type: "tiles" },
      create: { type: "tiles", settings: SETTINGS },
      update: { settings: SETTINGS },
    });
  });

  it.each([
    ["an unknown type", { type: "fog", settings: SETTINGS }],
    ["settings out of range", { type: "tiles", settings: { ...SETTINGS, every: 0 } }],
  ])("should refuse %s", async (_, body) => {
    expect((await save(body)).status).toBe(400);
  });

  it("should not save settings it refuses", async () => {
    await save({ type: "tiles", settings: {} });
    expect(prisma.revealSettings.upsert).not.toHaveBeenCalled();
  });
});
