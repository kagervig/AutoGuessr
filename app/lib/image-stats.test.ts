// Tests for recordImageResult.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { stats } = vi.hoisted(() => ({ stats: { findUnique: vi.fn(), upsert: vi.fn() } }));
vi.mock("@/app/lib/prisma", () => ({ prisma: { imageStats: stats } }));

import { recordImageResult } from "./image-stats";

// Prisma only sends a query once it is awaited, so this stands in for that behaviour.
function createLazyQuery(send: () => void) {
  return { then: (resolve: (value: unknown) => void) => { send(); resolve({}); } };
}

const mockSend = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  stats.findUnique.mockResolvedValue({ correctGuesses: 1, incorrectGuesses: 2 });
  stats.upsert.mockImplementation((args) => createLazyQuery(() => mockSend(args)));
});

describe("recordImageResult", () => {
  it("saves a correct guess", async () => {
    await recordImageResult("img-1", true);
    expect(mockSend.mock.calls[0][0].update).toEqual({
      correctGuesses: { increment: 1 }, totalServes: { increment: 1 }, correctRatio: 0.5,
    });
  });

  it("saves an incorrect guess", async () => {
    await recordImageResult("img-1", false);
    expect(mockSend.mock.calls[0][0].update).toEqual({
      incorrectGuesses: { increment: 1 }, totalServes: { increment: 1 }, correctRatio: 0.25,
    });
  });

  it("starts the counts for an image without any", async () => {
    stats.findUnique.mockResolvedValue(null);
    await recordImageResult("img-1", true);
    expect(mockSend.mock.calls[0][0].create).toEqual({
      imageId: "img-1", correctGuesses: 1, incorrectGuesses: 0, totalServes: 1, correctRatio: 1,
    });
  });
});
