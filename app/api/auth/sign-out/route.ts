// POST /api/auth/sign-out — signs this browser out.
import type { NextRequest } from "next/server";
import { clearCookie } from "@/app/lib/cookies";
import { endSignIn, SIGN_IN_COOKIE } from "@/app/lib/sign-in";

export async function POST(request: NextRequest) {
  await endSignIn(request.cookies);
  return new Response(null, { status: 204, headers: { "Set-Cookie": clearCookie(SIGN_IN_COOKIE) } });
}
