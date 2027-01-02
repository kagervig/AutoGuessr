// The badges players can earn, and which ones a player's record has earned.

/** 1 is bronze, 2 silver and 3 gold. */
export type BadgeTier = 1 | 2 | 3;
export const TIER_NAMES: Record<BadgeTier, string> = { 1: "Bronze", 2: "Silver", 3: "Gold" };

/** Everything badges are judged on. */
export interface PlayerFacts {
  cardCount: number;
  /** Whether the player has a card for every car. */
  hasEveryCar: boolean;
  completeSets: number;
  /** Different decades among the player's cards. */
  cardDecades: number;
  ultraRareCards: number;
  dailies: number;
  bestStreak: number;
  perfectDailies: number;
  dailiesWithNoneRight: number;
  cleanHardcoreGames: number;
  /** Right answers in under 3 seconds, outside Time Attack. */
  quickAnswers: number;
  /** Right answers for the player's best maker. */
  bestMaker: number;
  bestDecade: number;
  longestHigherLower: number;
  bestTimeAttack: number;
  confirmedCars: number;
}

export interface Badge {
  id: string;
  name: string;
  /** What the player has to do, given the number for the tier. */
  describe: (goal: number) => string;
  /** The number to reach for each tier. A badge can leave tiers out. */
  goals: Partial<Record<BadgeTier, number>>;
  getValue: (facts: PlayerFacts) => number;
  /** Kept hidden until it is earned. */
  isSecret?: true;
}

export interface EarnedBadge {
  id: string;
  tier: BadgeTier;
}

export const BADGES = [
  {
    id: "first-daily", name: "Green Light", goals: { 1: 1 },
    describe: () => "Finish your first daily", getValue: (facts) => facts.dailies,
  },
  {
    id: "collector", name: "Collector", goals: { 1: 25, 2: 50, 3: 100 },
    describe: (goal) => `Keep ${goal} cards`, getValue: (facts) => facts.cardCount,
  },
  {
    id: "country-sets", name: "Set Complete", goals: { 1: 1, 2: 3, 3: 6 },
    describe: (goal) => (goal === 1 ? "Finish a country's set" : `Finish ${goal} countries' sets`),
    getValue: (facts) => facts.completeSets,
  },
  {
    id: "full-binder", name: "Full Binder", goals: { 3: 1 },
    describe: () => "Keep a card for every car", getValue: (facts) => Number(facts.hasEveryCar),
  },
  {
    id: "streak", name: "On a Roll", goals: { 1: 3, 2: 7, 3: 30 },
    describe: (goal) => `Play ${goal} dailies in a row`, getValue: (facts) => facts.bestStreak,
  },
  {
    id: "century", name: "Century", goals: { 3: 100 },
    describe: (goal) => `Play ${goal} dailies in a row`, getValue: (facts) => facts.bestStreak,
  },
  {
    id: "perfect-daily", name: "Pole Position", goals: { 1: 1, 2: 5, 3: 20 },
    describe: (goal) => (goal === 1 ? "Get every car right in a daily" : `Get every car right in ${goal} dailies`),
    getValue: (facts) => facts.perfectDailies,
  },
  {
    id: "clean-hardcore", name: "Clean Sheet", goals: { 1: 1, 2: 5, 3: 20 },
    describe: (goal) => (goal === 1 ? "Get every car right in a Hardcore game" : `Get every car right in ${goal} Hardcore games`),
    getValue: (facts) => facts.cleanHardcoreGames,
  },
  {
    id: "quick", name: "Quick Shift", goals: { 1: 10, 2: 50, 3: 200 },
    describe: (goal) => `Get ${goal} cars right in under 3 seconds each`, getValue: (facts) => facts.quickAnswers,
  },
  {
    id: "maker", name: "Marque Expert", goals: { 1: 25, 2: 75, 3: 200 },
    describe: (goal) => `Get ${goal} cars right from one maker`, getValue: (facts) => facts.bestMaker,
  },
  {
    id: "decade", name: "Decade Expert", goals: { 1: 25, 2: 75, 3: 200 },
    describe: (goal) => `Get ${goal} cars right from one decade`, getValue: (facts) => facts.bestDecade,
  },
  {
    id: "time-attack", name: "Fast Lap", goals: { 1: 5, 2: 10, 3: 15 },
    describe: (goal) => `Get ${goal} cars right in one Time Attack`, getValue: (facts) => facts.bestTimeAttack,
  },
  {
    id: "higher-lower", name: "Time Line", goals: { 1: 5, 2: 10, 3: 20 },
    describe: (goal) => `Get ${goal} pairs in a row in Higher or Lower`, getValue: (facts) => facts.longestHigherLower,
  },
  {
    id: "community", name: "Pit Crew", goals: { 1: 1, 2: 10, 3: 50 },
    describe: (goal) => (goal === 1 ? "Identify a car for the community" : `Identify ${goal} cars for the community`),
    getValue: (facts) => facts.confirmedCars,
  },
  {
    id: "stalled", name: "Stalled", goals: { 1: 1 }, isSecret: true,
    describe: () => "Get every car wrong in a daily", getValue: (facts) => facts.dailiesWithNoneRight,
  },
  {
    id: "barn-find", name: "Barn Find", goals: { 2: 1 }, isSecret: true,
    describe: () => "Keep an ultra rare card", getValue: (facts) => facts.ultraRareCards,
  },
  {
    id: "time-traveller", name: "Time Traveller", goals: { 3: 8 }, isSecret: true,
    describe: (goal) => `Keep cards from ${goal} different decades`, getValue: (facts) => facts.cardDecades,
  },
] as const satisfies readonly Badge[];
export type BadgeId = (typeof BADGES)[number]["id"];

export function findBadge(id: string): Badge | undefined {
  return BADGES.find((badge) => badge.id === id);
}

/** Lowest first. */
export function getGoals(badge: Badge): { tier: BadgeTier; goal: number }[] {
  return ([1, 2, 3] as const).flatMap((tier) => {
    const goal = badge.goals[tier];
    return goal === undefined ? [] : [{ tier, goal }];
  });
}

/** Every tier the record has reached. */
export function findEarnedBadges(facts: PlayerFacts): EarnedBadge[] {
  return BADGES.flatMap((badge) =>
    getGoals(badge)
      .filter(({ goal }) => badge.getValue(facts) >= goal)
      .map(({ tier }) => ({ id: badge.id, tier })),
  );
}
