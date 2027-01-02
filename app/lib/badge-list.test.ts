// Tests for what is shown for each badge.
import { expect, it } from "vitest";
import { countEarned, listBadges } from "./badge-list";

const find = (id: string, earned: Parameters<typeof listBadges>[0] = []) => listBadges(earned).find((badge) => badge.id === id);

it("says how to earn a badge the player doesn't have", () => {
  expect(find("collector")).toMatchObject({ tier: null, description: "Keep 25 cards", next: null });
});

it("shows the highest tier and what comes after it", () => {
  expect(find("collector", [{ id: "collector", tier: 2 }, { id: "collector", tier: 1 }])).toMatchObject({
    tier: 2, description: "Keep 50 cards", next: "Keep 100 cards",
  });
});

it("has nothing after gold", () => {
  expect(find("collector", [{ id: "collector", tier: 3 }])?.next).toBeNull();
});

it("doesn't give a secret away", () => {
  expect(find("stalled")).toMatchObject({ name: "Secret badge", description: "Keep playing to find it" });
});

it("names a secret once it is earned", () => {
  expect(find("stalled", [{ id: "stalled", tier: 1 }])).toMatchObject({ name: "Stalled", isHidden: false });
});

it("counts a badge once, whatever its tiers", () => {
  expect(countEarned([{ id: "collector", tier: 1 }, { id: "collector", tier: 2 }])).toBe(1);
});
