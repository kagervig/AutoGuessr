// Tests for choosing how each Hardcore round hides its photo.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/lib/prisma", () => ({
  prisma: { featureFlag: { findMany: vi.fn() }, revealSettings: { findMany: vi.fn() } },
}));

import { prisma } from "@/app/lib/prisma";
import { getReveals, pickReveals } from "./reveal-settings-server";
import { getRevealType } from "./reveal-types";

const TILES = getRevealType("tiles").defaults;

function setFlags(flags: Record<string, boolean>) {
  const rows = Object.entries(flags).map(([key, enabled]) => ({ key, enabled }));
  vi.mocked(prisma.featureFlag.findMany).mockResolvedValue(rows as never);
}

async function getTiles() {
  return (await getReveals()).find((reveal) => reveal.type === "tiles")!;
}

beforeEach(() => {
  setFlags({});
  vi.mocked(prisma.revealSettings.findMany).mockResolvedValue([]);
});

describe("getReveals", () => {
  it("uses the defaults when nothing is saved", async () => {
    expect((await getTiles()).settings).toEqual(TILES);
  });

  it("uses saved settings", async () => {
    const settings = { ...TILES, every: 7 };
    vi.mocked(prisma.revealSettings.findMany).mockResolvedValue([{ type: "tiles", settings }] as never);
    expect((await getTiles()).settings).toEqual(settings);
  });

  it("ignores saved settings that no longer work", async () => {
    vi.mocked(prisma.revealSettings.findMany).mockResolvedValue([{ type: "tiles", settings: { start: 3 } }] as never);
    expect((await getTiles()).settings).toEqual(TILES);
  });
});

describe("pickReveals", () => {
  async function pickTypes(count: number) {
    return (await pickReveals(count)).map((reveal) => reveal.type);
  }

  it("gives every round a reveal", async () => {
    expect(await pickTypes(10)).toHaveLength(10);
  });

  it.each([0, 3])("uses each type once in the three rounds after round %i", async (start) => {
    expect((await pickTypes(6)).slice(start, start + 3).sort()).toEqual(["pixels", "scrambled", "tiles"]);
  });

  it("leaves out a type that is turned off", async () => {
    setFlags({ reveal_tiles: false });
    expect(await pickTypes(10)).not.toContain("tiles");
  });

  it("includes a type once it is turned on", async () => {
    setFlags({ reveal_spotlight: true });
    expect(await pickTypes(4)).toContain("spotlight");
  });

  it("falls back to the default types when every type is off", async () => {
    setFlags({ reveal_tiles: false, reveal_pixels: false, reveal_scrambled: false });
    expect((await pickTypes(3)).sort()).toEqual(["pixels", "scrambled", "tiles"]);
  });
});
