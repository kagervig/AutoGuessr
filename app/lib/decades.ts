// Decades for the Decade mode, and which model years can be trusted.

export const YEARS_PER_DECADE = 10;

// Used until the real list has loaded
export const FALLBACK_DECADES = [1960, 1970, 1980, 1990, 2000, 2010, 2020];

const FIRST_CAR_YEAR = 1885;
const YEARS_AHEAD = 2;

/** Matches model years that could be real, which leaves out typos such as 12018. */
export function getPlausibleYears(): { gte: number; lte: number } {
  return { gte: FIRST_CAR_YEAR, lte: new Date().getFullYear() + YEARS_AHEAD };
}

export function toDecade(year: number): number {
  return Math.floor(year / YEARS_PER_DECADE) * YEARS_PER_DECADE;
}

/** 1960 becomes "60s"; 2010 becomes "2010s". */
export function formatDecade(decade: number): string {
  return `${decade < 2000 ? decade % 100 : decade}s`;
}
