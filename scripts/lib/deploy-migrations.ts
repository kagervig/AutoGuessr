// Decides which deployments may change the database.

type Environment = Record<string, string | undefined>;

/** Previews share production's database, so they only migrate once they have one of their own. */
export function shouldMigrate(env: Environment): boolean {
  return env.VERCEL_ENV !== "preview" || env.HAS_PREVIEW_DATABASE === "true";
}
