// How much XP each thing is worth, and what it is recorded under so it can only pay once.

export const XP = {
  dailyFinished: 100,
  rightAnswer: 10,
  newCard: 15,
  identifiedCar: 25,
  /** The most that games other than the day's own daily can give in a day. */
  gamesPerDay: 300,
};

export function getDailyXp(rightCount: number): number {
  return XP.dailyFinished + XP.rightAnswer * rightCount;
}

/** Cuts a game's XP to what is left of the day's limit. */
export function limitGameXp(amount: number, earnedToday: number): number {
  return Math.max(0, Math.min(amount, XP.gamesPerDay - earnedToday));
}

/** Named after the challenge rather than the session, so playing the same one again pays nothing. */
export function getDailySource(challengeId: number): string {
  return `daily-${challengeId}`;
}

export function getCardsSource(sessionId: string): string {
  return `cards-${sessionId}`;
}

export function getGameSource(gameId: string): string {
  return `game-${gameId}`;
}

export function getBattleSource(battleId: string): string {
  return `battle-${battleId}`;
}

export function getCommunitySource(stagingImageId: string): string {
  return `community-${stagingImageId}`;
}

/** The day in UTC, as YYYY-MM-DD, which is when dailies change over. */
export function toDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}
