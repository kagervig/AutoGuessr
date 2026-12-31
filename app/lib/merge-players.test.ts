// Tests for which of a guest's cards and rewards move to their account. The database is the only stand-in.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mergePlayers } from "./merge-players";

const table = () => ({
  findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue(null),
  updateMany: vi.fn(), deleteMany: vi.fn(), update: vi.fn(),
});
const tx = {
  $queryRaw: vi.fn(), dailyChallengeSession: table(), playerCard: table(), cardGrant: table(), xpEvent: table(), gameSession: table(),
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

  it("keeps the guest's pack when the account has none", async () => {
    tx.cardGrant.findMany.mockImplementation(({ where }) =>
      Promise.resolve(where.playerId === "guest" ? [{ id: "guest-pack", key: "starter", claimedAt: new Date() }] : []));
    await mergePlayers(tx as never, "guest", "player");
    expect(tx.cardGrant.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [] } } });
  });
});
