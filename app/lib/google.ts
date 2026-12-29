// Signing in with Google. It asks only for the account's id, so no email, name or photo ever reaches us.
import * as openid from "openid-client";

const GOOGLE = new URL("https://accounts.google.com");
export const CALLBACK_PATH = "/api/auth/google/callback";

/** What has to match when Google sends the player back. */
export interface SignInAttempt {
  state: string;
  nonce: string;
  codeVerifier: string;
}

let config: Promise<openid.Configuration> | null = null;

/** False until Google's keys are in the environment, and then nothing offers to sign in. */
export function canSignIn(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

function getConfig(): Promise<openid.Configuration> {
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not set");
  config ??= openid.discovery(GOOGLE, id, secret).catch((error: unknown) => {
    config = null;
    throw error;
  });
  return config;
}

export async function startGoogleSignIn(origin: string): Promise<{ url: URL; attempt: SignInAttempt }> {
  const attempt = {
    state: openid.randomState(),
    nonce: openid.randomNonce(),
    codeVerifier: openid.randomPKCECodeVerifier(),
  };
  const url = openid.buildAuthorizationUrl(await getConfig(), {
    redirect_uri: `${origin}${CALLBACK_PATH}`,
    scope: "openid",
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: await openid.calculatePKCECodeChallenge(attempt.codeVerifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return { url, attempt };
}

/** Checks Google's answer and returns the account's id. Throws when anything doesn't match. */
export async function finishGoogleSignIn(callbackUrl: URL, attempt: SignInAttempt): Promise<string> {
  const tokens = await openid.authorizationCodeGrant(await getConfig(), callbackUrl, {
    expectedState: attempt.state,
    expectedNonce: attempt.nonce,
    pkceCodeVerifier: attempt.codeVerifier,
    idTokenExpected: true,
  });
  const claims = tokens.claims();
  if (!claims) throw new Error("Google sent no id token");
  return claims.sub;
}
