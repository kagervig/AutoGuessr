// Tests for which of a guest's cards move to their account. The database is the only stand-in.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mergePlayers } from "./merge-players";

const table = () => ({
  findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue(null),
  updateMany: vi.fn(), deleteMany: vi.fn(), update: vi.fn(),
});
const tx = {
  $queryRaw: vi.fn(), dailyChallengeSession: table(), playerCard: table(), xpEvent: table(), gameSession: table(),
  communityIdentification: table(), communityVote: table(), player: table(), playerStats: table(), playerDimensionStats: table(),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("mergePlayers", () => {
  it("leaves behind only photos the account already has, and keeps cards whose photo was deleted", async () => {
    // One card's photo has been deleted, so it has no id.
    tx.playerCard.findMany.mockResolvedValue([{ imageId: "front" }, { imageId: null }]);
    await mergePlayers(tx as never, "guest", "player");
    expect(tx.playerCard.updateMany.mock.calls[0][0].where.AND).toContainEqual({
      OR: [{ imageId: null }, { imageId: { notIn: ["front"] } }],
    });
  });
});
