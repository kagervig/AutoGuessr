// Tests for GET /api/leaderboard — how board rows are shaped into the response. The SQL's own filters
// (unsaved games, Time Attack > 60, archive dailies, switched-off modes) live in the query and are not re-tested here.
import { vi, describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({
  prisma: { $queryRaw: vi.fn(), xpEvent: { groupBy: vi.fn() } },
}));
vi.mock("@/app/lib/player", () => ({ getPlayerId: vi.fn() }));
vi.mock("@/app/lib/feature-flags-server", () => ({ getEnabledModes: vi.fn() }));

import { GET } from "./route";
import { prisma } from "@/app/lib/prisma";
import { getPlayerId } from "@/app/lib/player";
import { getEnabledModes } from "@/app/lib/feature-flags-server";
import { getLevelProgress } from "@/app/lib/levels";

const ALL_MODES = ["daily", "easy", "standard", "hardcore", "time_attack", "higher_lower"];

type Row = {
  who: string;
  playerId: string | null;
  initials: string | null;
  score: number;
  playedAt: Date;
  days: number;
  place: number;
  row: number;
  isTied: boolean;
  total: number;
  username: string | null;
  isNamed: boolean;
  avatar: string | null;
};

function row(over: Partial<Row>): Row {
  return {
    who: "w", playerId: null, initials: "AAA", score: 100, playedAt: new Date("2026-12-01T00:00:00Z"),
    days: 1, place: 1, row: 1, isTied: false, total: 1, username: null, isNamed: false, avatar: null, ...over,
  };
}

function request(params: Record<string, string> = {}) {
  const url = new URL("http://localhost/api/leaderboard");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return new NextRequest(url);
}

/** Board rows on the first $queryRaw call, place rows on the second. */
function mockQueries(boardRows: Row[], placeRows: { who: string; mode: string; place: number }[] = []) {
  vi.mocked(prisma.$queryRaw).mockResolvedValueOnce(boardRows).mockResolvedValueOnce(placeRows);
}

beforeEach(() => {
  // mockReset clears the mockResolvedValueOnce queue; clearAllMocks alone would leak unconsumed values between tests.
  vi.mocked(prisma.$queryRaw).mockReset();
  vi.mocked(prisma.xpEvent.groupBy).mockReset();
  vi.mocked(getEnabledModes).mockResolvedValue(ALL_MODES as never);
  vi.mocked(getPlayerId).mockResolvedValue(null);
  vi.mocked(prisma.xpEvent.groupBy).mockResolvedValue([] as never);
});

describe("GET /api/leaderboard", () => {
  it("returns one entry per board row", async () => {
    mockQueries([row({ who: "a", place: 1, row: 1, total: 2 }), row({ who: "b", place: 2, row: 2, total: 2 })]);
    const body = await (await GET(request({ board: "easy" }))).json();
    expect(body.entries).toHaveLength(2);
  });

  it("reports how many players are on the board", async () => {
    mockQueries([row({ total: 137 })]);
    const body = await (await GET(request({ board: "easy" }))).json();
    expect(body.total).toBe(137);
  });

  it("keeps the player's own place even when it is outside the top 20", async () => {
    vi.mocked(getPlayerId).mockResolvedValue("me");
    mockQueries([
      row({ who: "top", place: 1, row: 1, total: 99 }),
      row({ who: "me", playerId: "me", place: 47, row: 47, total: 99 }),
    ]);
    const body = await (await GET(request({ board: "easy" }))).json();
    expect(body.you.place).toBe(47);
  });

  it("names the next player to pass and the gap to them", async () => {
    vi.mocked(getPlayerId).mockResolvedValue("me");
    mockQueries([
      row({ who: "up", initials: "UPP", score: 130, place: 5, row: 5, total: 9 }),
      row({ who: "me", playerId: "me", score: 100, place: 6, row: 6, total: 9 }),
    ]);
    const body = await (await GET(request({ board: "easy" }))).json();
    expect(body.you.toPass).toEqual({ name: "UPP", gap: 30 });
  });

  it("never puts a player id in the response", async () => {
    vi.mocked(getPlayerId).mockResolvedValue("secret-id");
    mockQueries([row({ who: "secret-id", playerId: "secret-id", isNamed: true, username: "Ace", place: 1, row: 1 })]);
    const text = await (await GET(request({ board: "easy" }))).text();
    expect(text).not.toContain("secret-id");
  });

  it("shows a named player by their username", async () => {
    mockQueries([row({ playerId: "p2", isNamed: true, username: "Ace", avatar: "gold-key" })]);
    const body = await (await GET(request({ board: "easy" }))).json();
    expect(body.entries[0].name).toBe("Ace");
  });

  it("gives a named player the level from their lifetime XP", async () => {
    vi.mocked(prisma.xpEvent.groupBy).mockResolvedValue([{ playerId: "p2", _sum: { amount: 2500 } }] as never);
    mockQueries([row({ playerId: "p2", isNamed: true, username: "Ace" })]);
    const body = await (await GET(request({ board: "easy" }))).json();
    expect(body.entries[0].level).toBe(getLevelProgress(2500).level);
  });

  it("shows an unnamed player by their initials with no level", async () => {
    mockQueries([row({ playerId: null, isNamed: false, initials: "ZZZ" })]);
    const body = await (await GET(request({ board: "easy" }))).json();
    expect(body.entries[0]).toMatchObject({ name: "ZZZ", level: null, avatarId: null, isGuest: true });
  });

  it("converts a Higher or Lower score to its streak length", async () => {
    mockQueries([row({ score: 1500 })]); // 50·5·6
    const body = await (await GET(request({ board: "higher_lower" }))).json();
    expect(body.entries[0].score).toBe(5);
  });

  it("puts each podium player's per-mode places on their entry", async () => {
    mockQueries([row({ who: "a", place: 1, row: 1 })], [
      { who: "a", mode: "easy", place: 1 },
      { who: "a", mode: "standard", place: 4 },
    ]);
    const body = await (await GET(request({ board: "easy" }))).json();
    expect(body.entries[0].places).toEqual({ easy: 1, standard: 4 });
  });

  it("accepts the legacy ?mode= param as the board", async () => {
    mockQueries([row({})]);
    const res = await GET(request({ mode: "standard" }));
    expect(res.status).toBe(200);
  });

  it("returns an empty board with no entries and no you", async () => {
    mockQueries([]);
    const body = await (await GET(request({ board: "easy" }))).json();
    expect(body).toEqual({ entries: [], you: null, total: 0 });
  });

  it("rejects a board that does not exist", async () => {
    const res = await GET(request({ board: "nope" }));
    expect(res.status).toBe(400);
  });

  it("rejects an unknown period", async () => {
    const res = await GET(request({ board: "easy", period: "month" }));
    expect(res.status).toBe(400);
  });
});
