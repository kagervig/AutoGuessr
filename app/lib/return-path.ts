// Checks "return to" links from the URL so they can only lead to a page on this site.
const BASE = "http://internal.invalid";

/** Returns the path when it stays on this site, or null when it could lead elsewhere. */
export function toSafeReturnPath(value: string | undefined): string | null {
  if (!value?.startsWith("/")) return null;
  try {
    // Browsers read "//host" and "/\\host" as another site; parsing resolves them the same way.
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return null;
    return url.pathname.startsWith("//") ? null : `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
