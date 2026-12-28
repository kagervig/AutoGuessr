// Checks what the admin card editor sends before it is saved.
import type { CardReviewStatus } from "@/app/generated/prisma/client";

export const CARD_EDITIONS = ["std", "holo", "sup", "vin", "sec"] as const;
export type CardEdition = (typeof CARD_EDITIONS)[number];

const REVIEW_STATUSES: readonly CardReviewStatus[] = ["approved", "edited", "needs_changes"];
const MAX_NAME_LENGTH = 60;
const MAX_NOTE_LENGTH = 300;
// A full card is about 5 KB, so this only stops something that isn't a card.
const MAX_SETTINGS_LENGTH = 100_000;

/** A card's design and words, in the format the editor exports. */
export type CardSettings = { v: number } & Record<string, unknown>;

type Checked<T> = { value: T; error?: undefined } | { value?: undefined; error: string };

export interface CardInput {
  name: string;
  settings: CardSettings;
}

export interface CardReviewKey {
  make: string;
  edition: CardEdition;
}

export interface CardReviewInput extends CardReviewKey {
  status: CardReviewStatus;
  settings: CardSettings;
  note: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCardSettings(value: unknown): value is CardSettings {
  return isRecord(value) && typeof value.v === "number" && JSON.stringify(value).length <= MAX_SETTINGS_LENGTH;
}

export function parseCard(body: unknown): Checked<CardInput> {
  if (!isRecord(body)) return { error: "Expected { name, settings }" };
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > MAX_NAME_LENGTH) return { error: `A card needs a name of up to ${MAX_NAME_LENGTH} characters` };
  if (!isCardSettings(body.settings)) return { error: "These aren't card settings" };
  return { value: { name, settings: body.settings } };
}

export function parseCardReviewKey(body: unknown): Checked<CardReviewKey> {
  if (!isRecord(body)) return { error: "Expected { make, edition }" };
  const { make, edition } = body;
  if (typeof make !== "string" || !make || make.length > MAX_NAME_LENGTH) return { error: "make is required" };
  if (!CARD_EDITIONS.includes(edition as CardEdition)) return { error: "Unknown edition" };
  return { value: { make, edition: edition as CardEdition } };
}

export function parseCardReview(body: unknown): Checked<CardReviewInput> {
  const key = parseCardReviewKey(body);
  if (key.error !== undefined) return key;
  const { status, settings, note = "" } = body as Record<string, unknown>;
  if (!REVIEW_STATUSES.includes(status as CardReviewStatus)) return { error: "Unknown status" };
  if (!isCardSettings(settings)) return { error: "These aren't card settings" };
  if (typeof note !== "string" || note.length > MAX_NOTE_LENGTH) {
    return { error: `A note can be up to ${MAX_NOTE_LENGTH} characters` };
  }
  return { value: { ...key.value, status: status as CardReviewStatus, settings, note } };
}
