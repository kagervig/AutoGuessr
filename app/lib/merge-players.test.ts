// Tests for which of a guest's cards and rewards move to their account. The database is the only stand-in.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mergePlayers } from "./merge-players";

const table = () => ({
  findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue(null),
  updateMany: vi.fn(), deleteMany: vi.fn(), update: vi.fn(),
});
const tx = {
  $queryRaw: vi.fn(), dailyChallengeSession: table(), playerCard: table(), cardGrant: table(), xpEvent: table(), gameSession: table(),
  communityIdentification: table(), communityVote: table(), battle: { ...table(), count: vi.fn().mockResolvedValue(0) }, player: table(), playerStats: table(), playerDimensionStats: table(),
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

  describe("with a starter pack each", () => {
    const useGrants = (guestClaimedAt: Date | null, playerClaimedAt: Date | null) =>
      tx.cardGrant.findMany.mockImplementation(({ where }) => Promise.resolve([
        where.playerId === "guest"
          ? { id: "guest-pack", key: "starter", claimedAt: guestClaimedAt }
          : { id: "player-pack", key: "starter", claimedAt: playerClaimedAt },
      ]));

    it("takes back the guest's cards when both are open", async () => {
      useGrants(new Date(), new Date());
      await mergePlayers(tx as never, "guest", "player");
      expect(tx.playerCard.deleteMany).toHaveBeenCalledWith({ where: { grantId: { in: ["guest-pack"] } } });
    });

    it("keeps the guest's when only theirs is open", async () => {
      useGrants(new Date(), null);
      await mergePlayers(tx as never, "guest", "player");
      expect(tx.cardGrant.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["player-pack"] } } });
    });
  });

  it("lets the guest's unfinished match carry on", async () => {
    await mergePlayers(tx as never, "guest", "player");
    expect(tx.battle.updateMany.mock.calls).toEqual([[{ where: { playerId: "guest" }, data: { playerId: "player" } }]]);
  });

  it("ends the guest's unfinished match when the account has one", async () => {
    tx.battle.count.mockResolvedValueOnce(1);
    await mergePlayers(tx as never, "guest", "player");
    expect(tx.battle.updateMany).toHaveBeenCalledWith({
      where: { playerId: "guest", endedAt: null }, data: { isWon: false, endedAt: expect.any(Date) },
    });
  });

  it("keeps the guest's pack when the account has none", async () => {
    tx.cardGrant.findMany.mockImplementation(({ where }) =>
      Promise.resolve(where.playerId === "guest" ? [{ id: "guest-pack", key: "starter", claimedAt: new Date() }] : []));
    await mergePlayers(tx as never, "guest", "player");
    expect(tx.cardGrant.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [] } } });
  });
});
