import type { FilterConfig } from "@/app/lib/filter-config";

export interface GuessData {
  isCorrect: boolean;
  makePoints: number;
  modelPoints: number;
  yearBonus: number | null;
  yearDelta: number | null;
  timeBonus: number;
  modeMultiplier: number;
  proBonus: number;
  pointsEarned: number;
  rawInput: string;
  guessedVehicle: { make: string; model: string; year: number } | null;
}

export interface RoundData {
  sequenceNumber: number;
  imageUrl: string;
  image: {
    id: string;
    filename: string;
    vehicleId: string;
    vehicle: {
      make: string;
      model: string;
      year: number;
      countryOfOrigin: string;
    };
  };
  /** Higher or Lower only: the newer car of the pair. */
  comparisonImage?: { vehicle: { make: string; model: string; year: number } } | null;
  guess: GuessData | null;
}

export interface SessionData {
  id: string;
  mode: string;
  finalScore: number | null;
  rounds: RoundData[];
  maxScore: number;
  filterConfig?: FilterConfig | null;
}
