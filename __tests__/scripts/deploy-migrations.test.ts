// Tests which deployments may change the database.
import { describe, expect, it } from "vitest";
import { shouldMigrate } from "@/scripts/lib/deploy-migrations";

describe("shouldMigrate", () => {
  it("migrates for production", () => {
    expect(shouldMigrate({ VERCEL_ENV: "production" })).toBe(true);
  });

  it("migrates for a build outside Vercel", () => {
    expect(shouldMigrate({})).toBe(true);
  });

  it("leaves the database alone for a preview, which shares production's", () => {
    expect(shouldMigrate({ VERCEL_ENV: "preview" })).toBe(false);
  });

  it("migrates for a preview that has a database of its own", () => {
    expect(shouldMigrate({ VERCEL_ENV: "preview", HAS_PREVIEW_DATABASE: "true" })).toBe(true);
  });
});
