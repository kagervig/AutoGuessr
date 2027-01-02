// Tests for GET /api/deck/status.
import { expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({ prisma: { account: { findUnique: vi.fn() } } }));
vi.mock("@/app/lib/player-cards", () => ({ getDeckStatus: vi.fn().mockResolvedValue({ count: 0, today: "open", newest: [] }) }));

vi.mock("@/app/lib/starter-pack", () => ({ hasStarterPack: vi.fn().mockResolvedValue(true) }));

vi.mock("@/app/lib/battle", () => ({ getBattleSummary: vi.fn().mockResolvedValue({ carCount: 3, hasUnfinished: false }) }));

import { getDeckStatus } from "@/app/lib/player-cards";
import { GET } from "./route";

const PLAYER_ID = "11111111-1111-4111-8111-111111111111";
const URL = "http://localhost/api/deck/status";

it("looks up the player in the cookie", async () => {
  await GET(new NextRequest(URL, { headers: { Cookie: `ag_player=${PLAYER_ID}` } }));
  expect(getDeckStatus).toHaveBeenLastCalledWith(PLAYER_ID);
});

it("says when a starter pack is waiting", async () => {
  expect(await (await GET(new NextRequest(URL))).json()).toMatchObject({ hasStarterPack: true });
});

it("says how many cars could go in a battle hand", async () => {
  expect(await (await GET(new NextRequest(URL))).json()).toMatchObject({ battle: { carCount: 3 } });
});

it("treats someone without a cookie as having no deck", async () => {
  await GET(new NextRequest(URL));
  expect(getDeckStatus).toHaveBeenLastCalledWith(null);
});
