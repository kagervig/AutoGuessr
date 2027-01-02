// Tests for reading and saving the daily pack's colours.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, PATCH } from "./route";

vi.mock("@/app/lib/prisma", () => ({ prisma: { revealSettings: { findUnique: vi.fn(), upsert: vi.fn() } } }));
const { prisma } = await import("@/app/lib/prisma");

function save(body: unknown) {
  return PATCH(new NextRequest("http://localhost/api/admin/pack-colors", { method: "PATCH", body: JSON.stringify(body) }));
}

beforeEach(() => vi.clearAllMocks());

describe("GET /api/admin/pack-colors", () => {
  it.each([[null], [{ settings: { colors: ["pink"] } }]])("falls back to silver when the saved row is %j", async (row) => {
    vi.mocked(prisma.revealSettings.findUnique).mockResolvedValue(row as never);
    expect(await (await GET()).json()).toEqual({ colors: ["silver"] });
  });

  it("returns the saved colours", async () => {
    vi.mocked(prisma.revealSettings.findUnique).mockResolvedValue({ settings: { colors: ["red", "gold"] } } as never);
    expect(await (await GET()).json()).toEqual({ colors: ["red", "gold"] });
  });
});

describe("PATCH /api/admin/pack-colors", () => {
  it("rejects an empty list", async () => {
    expect((await save({ colors: [] })).status).toBe(400);
  });

  it("saves the colours on the daily pack's own row", async () => {
    await save({ colors: ["blue"] });
    expect(vi.mocked(prisma.revealSettings.upsert).mock.calls[0][0]).toMatchObject({
      where: { type: "daily_pack" },
      update: { settings: { colors: ["blue"] } },
    });
  });
});
