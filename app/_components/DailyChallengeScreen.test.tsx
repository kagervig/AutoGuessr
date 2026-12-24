// @vitest-environment happy-dom
// Tests for DailyChallengeScreen: giving up, retrying, resuming and returning to a finished result.
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import DailyChallengeScreen from "./DailyChallengeScreen";

const { mockPush, mockRouter } = vi.hoisted(() => {
  const mockPush = vi.fn();
  return { mockPush, mockRouter: { push: mockPush } };
});
vi.mock("next/navigation", () => ({ useRouter: () => mockRouter }));

const SESSION = {
  sessionId: "s-1",
  date: "2025-01-01",
  roundScores: [] as number[],
  rounds: [0, 1].map((i) => ({
    roundIndex: i,
    imageId: `img-${i}`,
    imageUrl: `https://img.test/car-${i}.jpg`,
    distractors: [{ vehicleId: "v-1", label: "Toyota Supra" }, { vehicleId: "v-2", label: "Honda NSX" }],
    bonusFlags: { isHardcore: false, isCotd: false, isRareFind: false },
  })),
};
const MISS = { correct: false, correctVehicleId: "v-1", score: 0, bonusesEarned: [], isFinal: false };

type Reply = { ok?: boolean; body: unknown };

function mockApi(replies: Record<string, Reply | Reply[]>) {
  global.fetch = vi.fn((input: string) => {
    const path = input.split("?")[0];
    const entry = replies[path];
    const reply = Array.isArray(entry) ? entry.shift() : entry;
    if (!reply) return Promise.reject(new Error(`Unexpected fetch: ${input}`));
    return Promise.resolve({ ok: reply.ok ?? true, json: () => Promise.resolve(reply.body) } as Response);
  }) as never;
}

beforeEach(() => {
  mockPush.mockReset();
  localStorage.clear();
});

describe("DailyChallengeScreen", () => {
  it("reveals the answer after Give Up", async () => {
    mockApi({ "/api/daily-challenge/session": { body: SESSION }, "/api/daily-challenge/guess": { body: MISS } });
    render(<DailyChallengeScreen />);
    await userEvent.click(await screen.findByRole("button", { name: "Give Up" }));
    expect(await screen.findByRole("dialog", { name: "Miss!" })).toHaveTextContent("Toyota Supra");
  });

  it("offers a retry when an answer can't be submitted", async () => {
    mockApi({
      "/api/daily-challenge/session": { body: SESSION },
      "/api/daily-challenge/guess": [{ ok: false, body: {} }, { body: MISS }],
    });
    render(<DailyChallengeScreen />);
    await userEvent.click(await screen.findByRole("button", { name: /Honda NSX/ }));
    await userEvent.click(within(await screen.findByRole("alert")).getByRole("button", { name: "Try Again" }));
    expect(await screen.findByRole("dialog", { name: "Miss!" })).toBeInTheDocument();
  });

  it("resumes at the first unanswered round", async () => {
    mockApi({ "/api/daily-challenge/session": { body: { ...SESSION, roundScores: [700] } } });
    render(<DailyChallengeScreen />);
    expect(await screen.findByText("Round 2")).toBeInTheDocument();
  });

  it("shows the saved result when the challenge is already finished", async () => {
    mockApi({
      "/api/daily-challenge/session": { ok: false, body: { error: "Already played", existingSessionId: "s-9" } },
      "/api/daily-challenge/result": { body: { totalScore: 4321, rank: 1, totalPlayers: 100, topPercent: 1 } },
    });
    render(<DailyChallengeScreen />);
    expect(await screen.findByText((4321).toLocaleString())).toBeInTheDocument();
  });

  it("asks before leaving an unfinished challenge", async () => {
    mockApi({ "/api/daily-challenge/session": { body: SESSION } });
    render(<DailyChallengeScreen />);
    await userEvent.click(await screen.findByRole("button", { name: "Home" }));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("goes home once leaving is confirmed", async () => {
    mockApi({ "/api/daily-challenge/session": { body: SESSION } });
    render(<DailyChallengeScreen />);
    await userEvent.click(await screen.findByRole("button", { name: "Home" }));
    await userEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(mockPush).toHaveBeenCalledWith("/");
  });
});
