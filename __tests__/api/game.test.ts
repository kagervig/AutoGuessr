import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/game/route";

vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    imageStats: {
      findMany: vi.fn(),
    },
    image: {
      findMany: vi.fn(),
    },
    player: {
      upsert: vi.fn(),
    },
    gameSession: {
      create: vi.fn(),
    },
    round: {
      create: vi.fn(),
      update: vi.fn(),
    },
    vehicle: {
      findMany: vi.fn(),
    },
    featureFlag: {
      findMany: vi.fn(),
    },
    revealSettings: {
      findMany: vi.fn(),
    },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  },
}));

vi.mock("@/app/lib/game", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/app/lib/game")>();
  return {
    ...actual,
    imageUrl: vi.fn((filename: string) => `https://cdn.example.com/${filename}`),
  };
});

const { prisma } = await import("@/app/lib/prisma");

const GAME_ID = "game-abc123";

const FAKE_IMAGE = {
  id: "img-1",
  filename: "car.jpg",
  vehicleId: "v-1",
  vehicle: { id: "v-1", make: "Toyota", model: "Supra", year: 1993, era: "modern" },
};

const FAKE_ROUND = { id: "round-1", gameId: GAME_ID };

function makeRequest(params: Record<string, string>) {
  const url = new URL("http://localhost/api/game");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return new NextRequest(url.toString());
}

beforeEach(() => {
  vi.clearAllMocks();

  // Provide enough images to pass the minimum-4 check
  vi.mocked(prisma.image.findMany).mockResolvedValue(
    Array.from({ length: 10 }, (_, i) => ({ ...FAKE_IMAGE, id: `img-${i}` })) as never
  );

  vi.mocked(prisma.gameSession.create).mockResolvedValue({
    id: GAME_ID,
    sessionToken: "tok-xyz",
  } as never);

  vi.mocked(prisma.$transaction).mockResolvedValue(
    Array.from({ length: 10 }, (_, i) => ({ ...FAKE_ROUND, id: `round-${i}` })) as never
  );

  vi.mocked(prisma.imageStats.findMany).mockResolvedValue([]);

  // makes list for custom mode
  vi.mocked(prisma.vehicle.findMany).mockResolvedValue([
    { make: "Toyota" },
  ] as never);
});

describe("GET /api/game", () => {
  it("should return 400 for an invalid mode", async () => {
    const res = await GET(makeRequest({ mode: "invalid" }));
    expect(res.status).toBe(400);
  });

  it("should return 400 for daily, which has its own endpoint", async () => {
    const res = await GET(makeRequest({ mode: "daily" }));
    expect(res.status).toBe(400);
  });

  it("should treat unreadable filters as no filters", async () => {
    const res = await GET(makeRequest({ mode: "custom", filter: "{oops" }));
    expect(res.status).toBe(200);
  });

  it("should keep an untimed Garage session open for a day", async () => {
    vi.mocked(prisma.vehicle.findMany).mockResolvedValue([]);
    const res = await GET(makeRequest({ mode: "practice" }));
    expect(res.headers.get("Set-Cookie")).toContain(`Max-Age=${24 * 60 * 60};`);
  });

  it("should only query images where isActive is true", async () => {
    await GET(makeRequest({ mode: "custom" }));
    const [call] = vi.mocked(prisma.image.findMany).mock.calls;
    expect((call[0] as { where: { isActive: boolean } }).where.isActive).toBe(true);
  });

  it("should return 400 when all images are inactive", async () => {
    vi.mocked(prisma.image.findMany).mockResolvedValueOnce([]);
    const res = await GET(makeRequest({ mode: "custom" }));
    expect(res.status).toBe(400);
  });

  it("should return gameId (not sessionId) in the response body", async () => {
    const res = await GET(makeRequest({ mode: "custom" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.gameId).toBe(GAME_ID);
    expect(data.sessionId).toBeUndefined();
  });

  it("should set an HttpOnly session cookie named for the gameId", async () => {
    const res = await GET(makeRequest({ mode: "custom" }));
    const setCookie = res.headers.get("Set-Cookie") ?? "";
    // Cookie name must match st_<gameId>; value is a UUID generated at request time
    expect(setCookie).toMatch(new RegExp(`^st_${GAME_ID}=[0-9a-f-]+`));
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Strict");
  });

  it("should ask for a decade in Decade mode", async () => {
    const res = await GET(makeRequest({ mode: "decade" }));
    expect(res.status).toBe(400);
  });

  describe("Higher or Lower", () => {
    async function startGame() {
      vi.mocked(prisma.image.findMany).mockResolvedValue([
        { id: "img-old", filename: "old.jpg", vehicleId: "v-old", vehicle: { year: 1965 } },
        { id: "img-new", filename: "new.jpg", vehicleId: "v-new", vehicle: { year: 1995 } },
      ] as never);
      return (await GET(makeRequest({ mode: "higher_lower" }))).json();
    }

    it("should show both cars", async () => {
      const { rounds } = await startGame();
      expect(rounds[0].pair.map((car: { vehicleId: string }) => car.vehicleId).sort()).toEqual(["v-new", "v-old"]);
    });

    it("should not send the years", async () => {
      expect(JSON.stringify(await startGame())).not.toMatch(/1965|1995/);
    });

    it("should save the older car as the answer", async () => {
      await startGame();
      expect(vi.mocked(prisma.round.create).mock.calls[0][0].data).toMatchObject({ imageId: "img-old", comparisonImageId: "img-new" });
    });
  });

  describe("Time Attack", () => {
    async function startGame() {
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue(
        ["Saab", "Volvo", "Fiat", "Lancia", "Opel"].map((make, i) => ({ id: `v-${i}`, make, model: "One", era: "modern", categories: [] })) as never,
      );
      return (await GET(makeRequest({ mode: "time_attack" }))).json();
    }

    it("should offer four choices per car", async () => {
      const { rounds, easyChoices } = await startGame();
      expect(easyChoices[rounds[0].roundId]).toHaveLength(4);
    });

    it("should give 30 seconds", async () => {
      expect((await startGame()).timeLimitMs).toBe(30_000);
    });

    it("should prepare more cars than a normal game", async () => {
      vi.mocked(prisma.image.findMany).mockResolvedValue(
        Array.from({ length: 80 }, (_, i) => ({ ...FAKE_IMAGE, id: `img-${i}` })) as never,
      );
      vi.mocked(prisma.$transaction).mockResolvedValue(Array.from({ length: 60 }, (_, i) => ({ ...FAKE_ROUND, id: `round-${i}` })) as never);
      expect((await startGame()).rounds).toHaveLength(60);
    });
  });

  describe("Hardcore", () => {
    beforeEach(() => {
      const rows = Array.from({ length: 10 }, (_, i) => ({ id: `img-${i}`, filename: "car.jpg", vehicleId: `v-${i}`, vId: `v-${i}`, make: "Toyota", model: `Model ${i}`, year: 1993 }));
      vi.mocked(prisma.$queryRaw).mockResolvedValueOnce(rows).mockResolvedValueOnce([]);
      vi.mocked(prisma.vehicle.findMany).mockResolvedValue([]);
      vi.mocked(prisma.featureFlag.findMany).mockResolvedValue([]);
      vi.mocked(prisma.revealSettings.findMany).mockResolvedValue([]);
    });

    it("should tell the player how each photo is hidden", async () => {
      const data = await (await GET(makeRequest({ mode: "hardcore" }))).json();
      expect(data.rounds.slice(0, 3).map((r: { reveal: { type: string } }) => r.reveal.type).sort()).toEqual(["pixels", "scrambled", "tiles"]);
    });

    it("should save with each round the reveal the player sees", async () => {
      const data = await (await GET(makeRequest({ mode: "hardcore" }))).json();
      const saved = vi.mocked(prisma.round.create).mock.calls.map(([{ data }]) => data.reveal);
      expect(saved).toEqual(data.rounds.map((r: { reveal: object }) => r.reveal));
    });
  });
});
