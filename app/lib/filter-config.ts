// The vehicle filters a player picks for Custom, Garage and Decade games, and how they travel in URLs.
import { toDecade } from "./decades";

export interface FilterConfig {
  categorySlugs?: string[];
  regionSlugs?: string[];
  countries?: string[];
  makes?: string[];
  /** First year of the decade, such as 1980. */
  decade?: number;
}

type ParsedFilterConfig = Required<Omit<FilterConfig, "decade">> & Pick<FilterConfig, "decade">;

export function hasFilters(config: FilterConfig): boolean {
  return config.decade !== undefined || [config.categorySlugs, config.regionSlugs, config.countries, config.makes].some((values) => !!values?.length);
}

export function serializeFilterConfig(config: FilterConfig): string {
  return JSON.stringify(config);
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
}

function isDecade(value: unknown): value is number {
  return Number.isInteger(value) && value === toDecade(value as number);
}

/** Reads filters from a URL or the database. Anything unreadable counts as no filters. */
export function parseFilterConfig(raw: unknown): ParsedFilterConfig {
  let config: unknown = raw;
  if (typeof raw === "string") {
    try {
      // Links shared from older versions of the site are encoded twice.
      config = JSON.parse(raw.startsWith("%") ? decodeURIComponent(raw) : raw);
    } catch {
      config = {};
    }
  }
  const { categorySlugs, regionSlugs, countries, makes, decade } = (config ?? {}) as Record<string, unknown>;
  return {
    categorySlugs: toStringArray(categorySlugs),
    regionSlugs: toStringArray(regionSlugs),
    countries: toStringArray(countries),
    makes: toStringArray(makes),
    ...(isDecade(decade) ? { decade } : {}),
  };
}
