// A match of card battle: which plays it accepts, and what the browser may know about it. No database in here.
import { type BattleCall, type BattleCar, type BattleMode, canPlay, type RoundResult } from "./battle-rules";
import { BATTLE_STATS, type BattleStatKey } from "./battle-stats";
import type { EarnedCard } from "./player-cards";

/** A car with one of its photos on a card. */
export interface MatchCard extends BattleCar {
  card: EarnedCard;
}

/** What the player sends for a round. */
export interface Play {
  /** The round, counted from 0. */
  sequence: number;
  carId: string;
  stat: BattleStatKey;
  call: BattleCall;
}

export interface SavedRound {
  sequence: number;
  rival: MatchCard;
  rivalImageId: string;
  /** Null until the round is played. */
  play: (Omit<Play, "sequence"> & { result: RoundResult }) | null;
}

/** The whole match, including what the player mustn't see yet. */
export interface Match {
  id: string;
  mode: BattleMode;
  isWon: boolean | null;
  isOver: boolean;
  hand: MatchCard[];
  rounds: SavedRound[];
}

export interface HandCard {
  carId: string;
  card: EarnedCard;
  stats: Record<BattleStatKey, number>;
  /** Where each stat ranks among all cars, 0 to 1. Null in Blind, which gives no help. */
  ranks: number[] | null;
}

export interface PlayedRound extends Play {
  result: RoundResult;
  rival: {
    card: EarnedCard;
    /** The photo, so the player can report a wrong one. */
    imageId: string;
    /** Its number for the stat that was played. */
    value: number;
  };
}

/** What the browser is sent. */
export interface BattleState {
  id: string;
  mode: BattleMode;
  hand: HandCard[];
  rounds: PlayedRound[];
  /** The rival in the round to be played, in Easy only. */
  rivalPhotoUrl: string | null;
  isWon: boolean | null;
  isOver: boolean;
}

export type PlayCheck = "ok" | "repeated" | "out_of_step" | "not_allowed";

export function checkPlay(match: Match, { sequence, carId, stat, call }: Play): PlayCheck {
  const played = match.rounds.flatMap(({ play }) => play ?? []);
  const saved = match.rounds.find((round) => round.sequence === sequence)?.play;
  if (saved) {
    return saved.carId === carId && saved.stat === stat && saved.call === call ? "repeated" : "out_of_step";
  }
  if (match.isOver || sequence !== played.length) return "out_of_step";

  const card = match.hand.find(({ id }) => id === carId);
  if (!card || played.some((play) => play.carId === carId)) return "not_allowed";
  return canPlay(card, stat, played.map((play) => play.stat)) ? "ok" : "not_allowed";
}

/** Leaves out everything about a rival that the player hasn't met, except its photo in Easy. */
export function toBattleState({ id, mode, isWon, isOver, hand, rounds }: Match): BattleState {
  const next = rounds.find(({ play }) => !play);
  return {
    id, mode, isWon, isOver,
    hand: hand.map((card) => ({
      carId: card.id,
      card: card.card,
      stats: pickStats(card),
      ranks: mode === "easy" ? card.ranks : null,
    })),
    rounds: rounds.flatMap(({ sequence, rival, rivalImageId, play }) =>
      play ? { sequence, ...play, rival: { card: rival.card, imageId: rivalImageId, value: rival[play.stat] } } : [],
    ),
    rivalPhotoUrl: mode === "easy" && !isOver && next ? next.rival.card.imageUrl : null,
  };
}

function pickStats(card: MatchCard): Record<BattleStatKey, number> {
  return Object.fromEntries(BATTLE_STATS.map((stat) => [stat, card[stat]])) as Record<BattleStatKey, number>;
}
