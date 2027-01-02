import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated coverage output — not source code
    "coverage/**",
    "tmp/**",
    // The card editor: plain scripts that share globals, so the module rules don't fit
    "public/admin/card-builder/**",
    "public/card-engine/**",
    // Design prototype kept for reference, not app code
    "docs/daily-pack/prototype/**",
  ]),
]);

export default eslintConfig;
