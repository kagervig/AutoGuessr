// @vitest-environment happy-dom
// Tests for playing a match in the browser. The server is the only stand-in.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BattleState, HandCard, PlayedRound } from "@/app/lib/battle-match";
import { BattleScreen } from "./BattleScreen";

const { reloadProfile } = vi.hoisted(() => ({ reloadProfile: vi.fn() }));
vi.mock("@/app/_hooks/useProfile", () => ({
  useProfile: () => ({ avatarId: "plain-helmet", progress: { level: 7, xpIntoLevel: 50, xpForLevel: 200 } }),
  reloadProfile,
}));
vi.mock("@/app/_hooks/useDeckStatus", () => ({ useDeckStatus: () => null }));
// The page can't load scripts here, so the plain cards are used.
vi.mock("../DailyPack/card-engine", () => ({ loadCardEngine: () => new Promise(() => {}) }));

const toCard = (make: string, model: string) => ({
  vehicle: { make, model, year: 1980, countryOfOrigin: "Italy", rarity: "common" as const }, imageUrl: "",
});

function makeHandCard(carId: string): HandCard {
  return {
    carId, card: toCard("Fiat", `Model ${carId}`), ranks: null,
    stats: { powerHp: 100, topSpeedKmh: 180, zeroTo100: 9, weightKg: 1100, marketValueUsd: 9000, numberBuilt: 50_000 },
  };
}

const BATTLE: BattleState = {
  id: "battle-1", mode: "blind", rounds: [], rivalPhotoUrl: null, isWon: null, isOver: false,
  hand: [makeHandCard("A"), makeHandCard("B"), makeHandCard("C"), makeHandCard("D"), makeHandCard("E")],
};
const ROUND: PlayedRound = {
  sequence: 0, carId: "A", stat: "powerHp", call: "lower", result: "win",
  rival: { card: toCard("Ferrari", "Testarossa"), imageId: "photo-1", value: 390 },
};
const FINISHED: BattleState = {
  ...BATTLE, isOver: true, isWon: true,
  rounds: BATTLE.hand.map(({ carId }, sequence) => ({ ...ROUND, sequence, carId, result: sequence === 0 ? "lose" : "win" })),
};

function respond(status: number, body: unknown) {
  vi.mocked(fetch).mockResolvedValue({ ok: status < 400, status, json: () => Promise.resolve(body) } as Response);
}

const getStat = (name: RegExp) => within(screen.getByRole("region", { name: /^Your card/ })).getByRole("button", { name });

function playPower() {
  fireEvent.click(getStat(/^Power/));
  fireEvent.click(screen.getByRole("button", { name: "Less powerful than the rival" }));
}

beforeEach(() => {
  reloadProfile.mockReset();
  global.fetch = vi.fn();
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
  respond(200, { ...BATTLE, rounds: [ROUND] });
});

describe("BattleScreen", () => {
  it("asks for a call once a stat is chosen", () => {
    render(<BattleScreen battle={BATTLE} />);
    fireEvent.click(getStat(/^Power/));
    expect(screen.getByText("Power: 100 hp")).toBeInTheDocument();
  });

  it("waits for a stat before taking a call", () => {
    render(<BattleScreen battle={BATTLE} />);
    expect(screen.getByRole("button", { name: "Higher than the rival" })).toBeDisabled();
  });

  it("says how the car compares in Easy", () => {
    const ranks = [0.2, 0.5, 0.5, 0.5, 0.5, 0.5];
    render(<BattleScreen battle={{ ...BATTLE, mode: "easy", hand: BATTLE.hand.map((card) => ({ ...card, ranks })) }} />);
    fireEvent.click(getStat(/^Power/));
    expect(screen.getByText("Less powerful than 80% of all cars.")).toBeInTheDocument();
  });

  it("gives no comparison in Blind", () => {
    render(<BattleScreen battle={BATTLE} />);
    fireEvent.click(getStat(/^Power/));
    expect(screen.getByText("Rivals are usually close to your car.")).toBeInTheDocument();
  });

  it("keeps the way home and the player's level on the page", () => {
    render(<BattleScreen battle={BATTLE} />);
    expect(screen.getByRole("link", { name: "AUTOGUESSR" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Your profile, level 7" })).toHaveAttribute("href", "/profile");
  });

  it("refreshes the level once the match is over", async () => {
    respond(200, FINISHED);
    render(<BattleScreen battle={{ ...FINISHED, isOver: false, isWon: null, rounds: FINISHED.rounds.slice(0, 4), hand: BATTLE.hand }} />);
    fireEvent.click(getStat(/^Weight/));
    fireEvent.click(screen.getByRole("button", { name: "Lighter than the rival" }));
    await waitFor(() => expect(reloadProfile).toHaveBeenCalledOnce());
  });

  it("explains the rules without leaving the match", () => {
    render(<BattleScreen battle={BATTLE} />);
    fireEvent.click(screen.getByRole("button", { name: "How card battle works" }));
    expect(screen.getByRole("dialog", { name: "How card battle works" })).toBeInTheDocument();
  });

  // The lower number stays on the left, the way the bars under the stats point.
  it.each([
    [/^0 to 100/, "Faster", "Slower"],
    [/^Top speed/, "Slower", "Faster"],
    [/^Weight/, "Lighter", "Heavier"],
  ])("words the two calls to suit %s", (stat, first, second) => {
    render(<BattleScreen battle={BATTLE} />);
    fireEvent.click(getStat(stat));
    const calls = within(screen.getByRole("region", { name: "Your call" })).getAllByRole("button");
    expect(calls.map((call) => call.textContent)).toEqual([`${first} than the rival`, `${second} than the rival`]);
  });

  // A quicker car takes fewer seconds, so "Faster" is the call for the lower number.
  it("sends faster on 0 to 100 as the lower number", () => {
    render(<BattleScreen battle={BATTLE} />);
    fireEvent.click(getStat(/^0 to 100/));
    fireEvent.click(screen.getByRole("button", { name: "Faster than the rival" }));
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))).toMatchObject({ stat: "zeroTo100", call: "lower" });
  });

  it("sends the choices", () => {
    render(<BattleScreen battle={BATTLE} />);
    playPower();
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))).toEqual({
      sequence: 0, carId: "A", stat: "powerHp", call: "lower",
    });
  });

  it("shows the rival's number after the call", async () => {
    render(<BattleScreen battle={BATTLE} />);
    playPower();
    expect(await screen.findByText("390 hp")).toBeInTheDocument();
  });

  it("announces the result", async () => {
    render(<BattleScreen battle={BATTLE} />);
    playPower();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(
      "You win the round. The rival was the 1980 Ferrari Testarossa: 390 hp.",
    ));
  });

  it("begins the next round with a card that hasn't been played", async () => {
    render(<BattleScreen battle={BATTLE} />);
    playPower();
    fireEvent.click(await screen.findByRole("button", { name: "Next round" }));
    expect(screen.getByRole("region", { name: "Your card: Fiat Model B, 1980" })).toBeInTheDocument();
  });

  it("carries on from the round the player left", () => {
    render(<BattleScreen battle={{ ...BATTLE, rounds: [ROUND] }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Round 2 of 5");
  });

  it("doesn't offer a stat twice", () => {
    render(<BattleScreen battle={{ ...BATTLE, rounds: [ROUND] }} />);
    expect(getStat(/^Power Used, won in Round 1/)).toBeDisabled();
  });

  it("doesn't offer a card twice", () => {
    render(<BattleScreen battle={{ ...BATTLE, rounds: [ROUND] }} />);
    expect(screen.getByRole("button", { name: "Fiat Model A, Won" })).toBeDisabled();
  });

  it("lets the player try again when a round doesn't go through", async () => {
    respond(500, {});
    render(<BattleScreen battle={BATTLE} />);
    playPower();
    expect(await screen.findByText("That didn't go through. Try again.")).toBeInTheDocument();
  });

  it("shows the real result of a round played in another tab", async () => {
    respond(409, { battle: { ...BATTLE, rounds: [{ ...ROUND, call: "higher", result: "lose" }] } });
    render(<BattleScreen battle={BATTLE} />);
    playPower();
    expect(await screen.findByRole("heading", { name: "You lose the round" })).toBeInTheDocument();
  });

  it("says how the match ended", () => {
    respond(404, {});
    render(<BattleScreen battle={FINISHED} />);
    expect(screen.getByText("You won 4 of 5 rounds.")).toBeInTheDocument();
  });

  it("offers another match with the same cards", () => {
    respond(404, {});
    render(<BattleScreen battle={FINISHED} />);
    expect(screen.getByRole("link", { name: "Play again" })).toHaveAttribute("href", "/battle?again=battle-1");
  });
});
