// Tests for reading feature flags and their defaults.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/lib/prisma", () => ({ prisma: { featureFlag: { findMany: vi.fn(), findUnique: vi.fn() } } }));

import { prisma } from "@/app/lib/prisma";
import { FEATURE_FLAG_KEY } from "./feature-flags";
import { getEnabledModes, isFeatureEnabled } from "./feature-flags-server";

beforeEach(() => {
  vi.mocked(prisma.featureFlag.findMany).mockResolvedValue([]);
  vi.mocked(prisma.featureFlag.findUnique).mockResolvedValue(null);
});

describe("flags nobody has set", () => {
  it("are on by default", async () => {
    expect(await isFeatureEnabled(FEATURE_FLAG_KEY.ModeStandard)).toBe(true);
  });

  it("are off for modes that wait for an admin", async () => {
    expect(await isFeatureEnabled(FEATURE_FLAG_KEY.ModeHigherLower)).toBe(false);
  });
});

describe("getEnabledModes", () => {
  it("leaves out modes that wait for an admin", async () => {
    expect(await getEnabledModes()).not.toContain("higher_lower");
  });

  it("includes a mode once an admin turns it on", async () => {
    vi.mocked(prisma.featureFlag.findMany).mockResolvedValue([{ key: FEATURE_FLAG_KEY.ModeHigherLower, enabled: true }] as never);
    expect(await getEnabledModes()).toContain("higher_lower");
  });
});
