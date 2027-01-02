// Turns an answered car into a card design: the car maker's own look, with this car's details on it.
import type { CardVehicle } from "@/app/_hooks/useDailyChallengeSession";
import { BATTLE_STATS, type BattleStatKey, formatStat, STAT_TEXT } from "@/app/lib/battle-stats";
import { RARITIES } from "@/app/lib/constants";
import type { CardDesign, CardEdition, CardEngine } from "./card-engine";

const CARD_EDITION: CardEdition = "std";
const SET_NAME = "AUTOGUESSR DAILY PACK";
// The engine knows each stat by its own name, which picks its bar and its unit.
const ENGINE_STATS: Record<BattleStatKey, string> = {
  powerHp: "power", topSpeedKmh: "top", zeroTo100: "zs", weightKg: "weight", marketValueUsd: "price", numberBuilt: "made",
};
const ACCENTS_AND_PUNCTUATION = /[^\p{L}\p{N}]/gu;

interface PackPosition {
  cardNumber: number;
  cardCount: number;
  /** The pack named along the bottom of the card. */
  setName?: string;
}

function toMakeKey(make: string): string {
  return make.normalize("NFD").replace(ACCENTS_AND_PUNCTUATION, "").toLowerCase();
}

/** Returns null when there is no design for the car's maker. */
export function createCardDesign(
  engine: CardEngine, vehicle: CardVehicle, { cardNumber, cardCount, setName }: PackPosition,
): CardDesign | null {
  const makeKey = toMakeKey(vehicle.make);
  const maker = engine.makers.find(({ n }) => toMakeKey(n) === makeKey);
  if (!maker) return null;

  const design = engine.presets.maker(maker, CARD_EDITION);
  return {
    ...design,
    title: { ...design.title, text: vehicle.model, year: String(vehicle.year) },
    // The stats in a maker's design are for its sample car, so a car without its own shows none.
    stats: vehicle.stats
      ? {
          ...design.stats,
          on: true,
          items: BATTLE_STATS.map((stat) =>
            [ENGINE_STATS[stat], STAT_TEXT[stat].name, formatStat(stat, vehicle.stats![stat]), 1]),
        }
      : { ...design.stats, on: false },
    layout: { ...design.layout, spare: "photo" },
    rare: { ...design.rare, n: RARITIES.indexOf(vehicle.rarity) + 1, of: RARITIES.length },
    foot: { ...design.foot, set: setName ? `AUTOGUESSR ${setName.toUpperCase()}` : SET_NAME, no: `${cardNumber}/${cardCount}`, right: "" },
    // The deck tilts the card and casts its shadow.
    move: { ...design.move, x: 0, y: 0, sh: 0, halo: 0, idle: "none" },
  };
}
