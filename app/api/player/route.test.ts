// Tests for who may change a profile, and to what.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    account: { findUnique: vi.fn() },
    signIn: { findUnique: vi.fn() },
    player: { findUnique: vi.fn(), update: vi.fn() },
    xpEvent: { aggregate: vi.fn() },
    playerBadge: { findMany: vi.fn() },
  },
}));

import { prisma } from "@/app/lib/prisma";
import { DELETE, PATCH } from "./route";

const GUEST = { Cookie: "ag_player=11111111-1111-4111-8111-111111111111" };
const MEMBER = { Cookie: "ag_session=token" };

function patch(body: unknown, headers: Record<string, string> = MEMBER) {
  return PATCH(new NextRequest("http://localhost/api/player", { method: "PATCH", body: JSON.stringify(body), headers }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.signIn.findUnique).mockResolvedValue({ playerId: "member", expiresAt: new Date(Date.now() + 1e6) } as never);
  vi.mocked(prisma.xpEvent.aggregate).mockResolvedValue({ _sum: { amount: 0 } } as never);
  vi.mocked(prisma.playerBadge.findMany).mockResolvedValue([]);
});

describe("PATCH /api/player", () => {
  it("refuses a guest", async () => {
    expect((await patch({ coverId: "red" }, GUEST)).status).toBe(401);
  });

  it("says what is wrong with a name", async () => {
    expect(await (await patch({ username: "no spaces" })).json()).toEqual({ error: "Use 3 to 16 letters, numbers or underscores." });
  });

  it("refuses a cover the player hasn't unlocked", async () => {
    expect((await patch({ coverId: "black" })).status).toBe(403);
  });

  it("refuses a cover that doesn't exist", async () => {
    expect((await patch({ coverId: "plaid" })).status).toBe(400);
  });

  it("saves a cover the player has unlocked", async () => {
    await patch({ coverId: "red" });
    expect(prisma.player.update).toHaveBeenCalledWith({ where: { id: "member" }, data: { cover: "red" } });
  });
});

describe("PATCH /api/player with an avatar", () => {
  it.each([["plaid", 400], ["champion-helmet", 403], ["dice-key", 403]])("refuses %s with %i", async (avatarId, status) => {
    expect((await patch({ avatarId })).status).toBe(status);
  });

  it("saves one that a badge has unlocked", async () => {
    vi.mocked(prisma.playerBadge.findMany).mockResolvedValue([{ badgeId: "streak", tier: 1 }] as never);
    await patch({ avatarId: "dice-key" });
    expect(prisma.player.update).toHaveBeenCalledWith({ where: { id: "member" }, data: { avatar: "dice-key" } });
  });
});

describe("DELETE /api/player", () => {
  it("refuses a guest", async () => {
    expect((await DELETE(new NextRequest("http://localhost/api/player", { method: "DELETE", headers: GUEST }))).status).toBe(401);
  });
});
