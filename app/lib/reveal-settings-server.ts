// Server-only access to the Hardcore reveals an admin has set up.
import { getRevealFlagKey } from "./feature-flags";
import { getFeatureFlagMap } from "./feature-flags-server";
import { shuffle } from "./game";
import { prisma } from "./prisma";
import { REVEAL_TYPES, getSettingsError, type Reveal, type Settings } from "./reveal-types";

/** Every reveal type with its saved settings, or its defaults when nothing usable is saved. */
export async function getReveals(): Promise<(Reveal & { isEnabled: boolean })[]> {
  const [flags, rows] = await Promise.all([getFeatureFlagMap(), prisma.revealSettings.findMany()]);
  const saved = new Map(rows.map((row) => [row.type, row.settings]));
  return REVEAL_TYPES.map(({ id, defaults }) => {
    const settings = saved.get(id);
    return {
      type: id,
      settings: getSettingsError(id, settings) ? defaults : (settings as Settings),
      isEnabled: flags[getRevealFlagKey(id)],
    };
  });
}

/**
 * Picks how each round hides its photo. Every run of rounds uses each enabled type once, in a random order.
 *
 * Hardcore can't work without a reveal, so when every type is off it uses the ones that are on by default.
 */
export async function pickReveals(roundCount: number): Promise<Reveal[]> {
  const reveals = await getReveals();
  const enabled = reveals.filter((reveal) => reveal.isEnabled);
  const isOnByDefault = new Set(REVEAL_TYPES.filter((type) => !type.isOffByDefault).map((type) => type.id));
  const pool = (enabled.length ? enabled : reveals.filter((reveal) => isOnByDefault.has(reveal.type)))
    .map(({ type, settings }) => ({ type, settings }));
  const runs = Array.from({ length: Math.ceil(roundCount / pool.length) }, () => shuffle(pool));
  return runs.flat().slice(0, roundCount);
}
