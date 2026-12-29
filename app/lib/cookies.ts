// Writes the cookies that recognize a player. Scripts on the page can't read them.

export function createCookie(name: string, value: string, maxAgeSeconds: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${value}; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}; Path=/${secure}`;
}

export function clearCookie(name: string): string {
  return createCookie(name, "", 0);
}
