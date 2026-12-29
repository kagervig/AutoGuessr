// Which model years can be trusted.

const FIRST_CAR_YEAR = 1885;
const YEARS_AHEAD = 2;

/** Matches model years that could be real, which leaves out typos such as 12018. */
export function getPlausibleYears(): { gte: number; lte: number } {
  return { gte: FIRST_CAR_YEAR, lte: new Date().getFullYear() + YEARS_AHEAD };
}
