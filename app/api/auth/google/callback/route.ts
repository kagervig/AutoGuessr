// GET /api/auth/google/callback — where Google sends the player back to, signed in or not.
import type { NextRequest } from "next/server";
import { awardBadges, tryAward } from "@/app/lib/awards";
import { clearCookie } from "@/app/lib/cookies";
import { finishGoogleSignIn } from "@/app/lib/google";
import { getPlayer, GUEST_COOKIE } from "@/app/lib/player";
import { getProfile } from "@/app/lib/profile";
import { toSafeReturnPath } from "@/app/lib/return-path";
import { createSignIn, findOrCreateAccount } from "@/app/lib/sign-in";
import { ATTEMPT_COOKIE, readAttempt } from "@/app/lib/sign-in-attempt";

export async function GET(request: NextRequest) {
  const attempt = readAttempt(request.cookies.get(ATTEMPT_COOKIE)?.value);
  // The player chose Cancel, or came back after the attempt ran out.
  if (!attempt || request.nextUrl.searchParams.has("error")) return leave(request, "/profile?signIn=cancelled");

  try {
    const googleId = await finishGoogleSignIn(new URL(request.url), attempt);
    const current = await getPlayer(request.cookies);
    const playerId = await findOrCreateAccount(googleId, current && !current.isSignedIn ? current.id : null);
    await tryAward(() => awardBadges(playerId, null));
    const signInCookie = await createSignIn(playerId);
    const { username } = await getProfile({ id: playerId, isSignedIn: true });
    // Someone without a name is asked for one on their profile.
    const path = username ? toSafeReturnPath(attempt.returnTo) : null;
    return leave(request, path ?? "/profile", [signInCookie, clearCookie(GUEST_COOKIE)]);
  } catch (error) {
    console.error("[sign-in] Google sign-in failed:", error);
    return leave(request, "/profile?signIn=failed");
  }
}

function leave(request: NextRequest, path: string, cookies: string[] = []): Response {
  const response = new Response(null, {
    status: 302, headers: { Location: new URL(path, request.nextUrl.origin).href, "Cache-Control": "no-store" },
  });
  for (const cookie of [...cookies, clearCookie(ATTEMPT_COOKIE)]) response.headers.append("Set-Cookie", cookie);
  return response;
}
