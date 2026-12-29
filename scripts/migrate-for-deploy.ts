// Runs the database migrations as part of a build, except for previews that share production's database.
import { execSync } from "node:child_process";
import { shouldMigrate } from "./lib/deploy-migrations";

if (shouldMigrate(process.env)) {
  execSync("prisma migrate deploy", { stdio: "inherit" });
} else {
  console.log(
    "[migrate] Skipped: this preview uses production's database. Once previews have a database of their own, " +
      "set HAS_PREVIEW_DATABASE=true for the Preview environment.",
  );
}
