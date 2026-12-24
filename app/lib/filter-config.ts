// The vehicle filters a player picks for Custom and Garage games, and how they travel in URLs.
export interface FilterConfig {
  categorySlugs?: string[];
  regionSlugs?: string[];
  countries?: string[];
  makes?: string[];
}

export function hasFilters(config: FilterConfig): boolean {
  return [config.categorySlugs, config.regionSlugs, config.countries, config.makes].some((values) => !!values?.length);
}

export function serializeFilterConfig(config: FilterConfig): string {
  return JSON.stringify(config);
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
}

/** Reads filters from a URL or the database. Anything unreadable counts as no filters. */
export function parseFilterConfig(raw: unknown): Required<FilterConfig> {
  let config: unknown = raw;
  if (typeof raw === "string") {
    try {
      // Links shared from older versions of the site are encoded twice.
      config = JSON.parse(raw.startsWith("%") ? decodeURIComponent(raw) : raw);
    } catch {
      config = {};
    }
  }
  const { categorySlugs, regionSlugs, countries, makes } = (config ?? {}) as Record<string, unknown>;
  return {
    categorySlugs: toStringArray(categorySlugs),
    regionSlugs: toStringArray(regionSlugs),
    countries: toStringArray(countries),
    makes: toStringArray(makes),
  };
}
