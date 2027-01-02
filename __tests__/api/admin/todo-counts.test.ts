// Tests for the counts in the admin sidebar.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/lib/prisma", () => ({
  prisma: { stagingImage: { count: vi.fn() }, imageReport: { findMany: vi.fn() } },
}));

import { GET } from "@/app/api/admin/todo-counts/route";
import { prisma } from "@/app/lib/prisma";

describe("GET /api/admin/todo-counts", () => {
  it("should count waiting photos and reported images", async () => {
    vi.mocked(prisma.stagingImage.count).mockResolvedValue(4);
    vi.mocked(prisma.imageReport.findMany).mockResolvedValue([{ imageId: "img-1" }, { imageId: "img-2" }] as never);
    expect(await (await GET()).json()).toEqual({ "review-queue": 4, "player-reports": 2 });
  });
});
