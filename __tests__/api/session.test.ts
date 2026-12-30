import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/session/route";

vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    gameSession: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

vi.mock("@/app/lib/game", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/lib/game")>()),
  imageUrl: vi.fn((filename: string) => `https://cdn.example.com/${filename}`),
}));

const { prisma } = await import("@/app/lib/prisma");

const GAME_ID = "game-abc123";

function makeRequest(params: Record<string, string>) {
  const url = new URL("http://localhost/api/session");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return new NextRequest(url.toString());
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/session", () => {
  it("should return 400 when gameId is missing", async () => {
    const res = await GET(makeRequest({}));
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe("gameId is required");
  });

  it("should return 400 when only sessionId is provided (param renamed)", async () => {
    const res = await GET(makeRequest({ sessionId: GAME_ID }));
    expect(res.status).toBe(400);
  });

  it("should return 404 when session not found", async () => {
    vi.mocked(prisma.gameSession.findUnique).mockResolvedValue(null);
    const res = await GET(makeRequest({ gameId: GAME_ID }));
    expect(res.status).toBe(404);
  });

  it("should return 200 with session data when found", async () => {
    vi.mocked(prisma.gameSession.findUnique).mockResolvedValue({
      id: GAME_ID,
      playerId: null,
      mode: "standard",
      finalScore: 1500,
      rounds: [],
    } as never);
    const res = await GET(makeRequest({ gameId: GAME_ID }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.id).toBe(GAME_ID);
  });

  it("should return the maximum score for the mode and number of rounds", async () => {
    const image = { id: "img-1", filename: "car.jpg", vehicleId: "v-1", vehicle: {} };
    vi.mocked(prisma.gameSession.findUnique).mockResolvedValue({
      id: GAME_ID,
      mode: "easy",
      rounds: [{ image, guess: null }, { image, guess: null }],
    } as never);
    const res = await GET(makeRequest({ gameId: GAME_ID }));
    expect((await res.json()).maxScore).toBe(1600);
  });

  it.each(["sessionToken", "playerId"])("should not reveal the %s, since anyone with the link can read this", async (field) => {
    vi.mocked(prisma.gameSession.findUnique).mockResolvedValue({
      id: GAME_ID, mode: "easy", rounds: [], sessionToken: "secret", playerId: "player-1",
    } as never);
    const res = await GET(makeRequest({ gameId: GAME_ID }));
    expect(await res.json()).not.toHaveProperty(field);
  });

  it("should leave out Higher or Lower pairs that were never shown", async () => {
    const image = { filename: "a.jpg", vehicleId: "v-1" };
    vi.mocked(prisma.gameSession.findUnique).mockResolvedValue({
      id: GAME_ID, mode: "higher_lower", rounds: [{ id: "r-1", image, guess: { id: "g-1" } }, { id: "r-2", image, guess: null }],
    } as never);
    const res = await GET(makeRequest({ gameId: GAME_ID }));
    expect((await res.json()).rounds).toHaveLength(1);
  });

  function mockGame(endedAt: Date | null) {
    const image = { id: "img", filename: "car.jpg", vehicleId: "v", vehicle: { make: "Toyota", model: "Supra", year: 1993, countryOfOrigin: "Japan" } };
    vi.mocked(prisma.gameSession.findUnique).mockResolvedValue({
      id: GAME_ID,
      playerId: "player-secret",
      sessionToken: "token-secret",
      mode: "standard",
      endedAt,
      rounds: [
        { id: "answered", sequenceNumber: 1, image, guess: { id: "guess-1" } },
        { id: "unanswered", sequenceNumber: 2, image, guess: null },
      ],
    } as never);
  }

  async function getRoundIds() {
    const data = await (await GET(makeRequest({ gameId: GAME_ID }))).json();
    return data.rounds.map((round: { id: string }) => round.id);
  }

  it("should leave out unanswered rounds while the game is being played, because they hold the answers", async () => {
    mockGame(null);
    expect(await getRoundIds()).toEqual(["answered"]);
  });

  it("should return every round once the game has ended", async () => {
    mockGame(new Date());
    expect(await getRoundIds()).toEqual(["answered", "unanswered"]);
  });

  it("should not reveal the token or the player, since anyone with the link can ask", async () => {
    mockGame(new Date());
    const text = await (await GET(makeRequest({ gameId: GAME_ID }))).text();
    expect(text).not.toContain("secret");
  });
});
