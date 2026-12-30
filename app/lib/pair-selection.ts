// Picks the pairs of cars shown in Higher or Lower.

interface PairCandidate {
  vehicleId: string;
  vehicle: { year: number };
}

export interface CarPair<T> {
  older: T;
  newer: T;
}

/**
 * Pairs cars in the order given, using each vehicle at most once.
 *
 * @param minYearGap - The fewest years allowed between the two cars.
 */
export function selectPairs<T extends PairCandidate>(candidates: T[], maxPairs: number, minYearGap: number): CarPair<T>[] {
  const remaining = [...new Map(candidates.map((c) => [c.vehicleId, c])).values()];
  const pairs: CarPair<T>[] = [];
  while (pairs.length < maxPairs) {
    const first = remaining.shift();
    if (!first) break;
    const matchIndex = remaining.findIndex((c) => Math.abs(c.vehicle.year - first.vehicle.year) >= minYearGap);
    if (matchIndex === -1) continue;
    const [second] = remaining.splice(matchIndex, 1);
    const isFirstOlder = first.vehicle.year < second.vehicle.year;
    pairs.push(isFirstOlder ? { older: first, newer: second } : { older: second, newer: first });
  }
  return pairs;
}
