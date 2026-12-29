// Labels for the countries cars come from, which are stored both as codes and as names.
const SHORT_NAMES: Record<string, string> = { "United States": "USA", "United Kingdom": "UK" };
const OTHER_NAMES: Record<string, string> = {
  usa: "USA",
  uk: "UK",
  "great britain": "UK",
  england: "UK",
  korea: "South Korea",
  turkey: "Türkiye",
  "czech republic": "Czechia",
};
const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

const names = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
const labels = new Map<string, string>(Object.entries(OTHER_NAMES));
for (const first of LETTERS) {
  for (const second of LETTERS) {
    const code = first + second;
    const name = names.of(code);
    if (!name) continue;
    const label = SHORT_NAMES[name] ?? name;
    labels.set(code.toLowerCase(), label);
    labels.set(name.toLowerCase(), label);
  }
}

/** Returns null when the stored text is not a country. */
export function toCountryLabel(country: string): string | null {
  return labels.get(country.trim().toLowerCase()) ?? null;
}
