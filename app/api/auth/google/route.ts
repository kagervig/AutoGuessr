// GET /api/auth/google — sends the player to Google to sign in.
import type { NextRequest } from "next/server";
import { createCookie } from "@/app/lib/cookies";
import { canSignIn, startGoogleSignIn } from "@/app/lib/google";
import { toSafeReturnPath } from "@/app/lib/return-path";
import { ATTEMPT_COOKIE, ATTEMPT_SECONDS, writeAttempt } from "@/app/lib/sign-in-attempt";

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  if (!canSignIn()) return Response.json({ error: "Signing in isn't set up" }, { status: 503 });

  const returnTo = toSafeReturnPath(searchParams.get("returnTo") ?? undefined) ?? "/profile";
  try {
    const { url, attempt } = await startGoogleSignIn(origin);
    const response = new Response(null, { status: 302, headers: { Location: url.href, "Cache-Control": "no-store" } });
    response.headers.append("Set-Cookie", createCookie(ATTEMPT_COOKIE, writeAttempt({ ...attempt, returnTo }), ATTEMPT_SECONDS));
    return response;
  } catch (error) {
    console.error("[sign-in] Couldn't reach Google:", error);
    return Response.redirect(new URL("/profile?signIn=failed", origin));
  }
}
