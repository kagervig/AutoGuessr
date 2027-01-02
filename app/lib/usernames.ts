// The rules for the names players choose.
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";

import { USERNAME_HELP } from "./constants";

const USERNAME = /^[a-z0-9_]{3,16}$/i;
const RESERVED = /^(admin|administrator|moderator|mod|staff|support|system|autoguessr|deleted.*)$/;

const rudeWords = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

/** What a name is compared by, so two players can't differ only by capitals. */
export function toUsernameKey(username: string): string {
  return username.trim().toLowerCase();
}

/** Why a name can't be used, or null when it can. */
export function getUsernameProblem(username: string): string | null {
  if (!USERNAME.test(username)) return `Use ${USERNAME_HELP}.`;
  if (RESERVED.test(toUsernameKey(username))) return "That name is reserved.";
  // Underscores could be used to split a word up.
  if (rudeWords.hasMatch(username) || rudeWords.hasMatch(username.replaceAll("_", ""))) return "Please choose another name.";
  return null;
}
