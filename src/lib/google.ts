/**
 * Google sign-in configuration and helpers.
 *
 * Design note: Google is used purely as an *authentication* method. The
 * member's public identity on the wall stays anonymous — no Google name,
 * photograph or email is ever shown to anyone. Only the account linkage is
 * stored (an immutable subject id), so a Google address change cannot orphan
 * an account.
 *
 * Requires, at runtime:
 *   GOOGLE_CLIENT_ID
 *   GOOGLE_CLIENT_SECRET
 *
 * Create them at https://console.cloud.google.com/apis/credentials
 * (OAuth client type: Web application). See DEPLOY.md for the full walkthrough.
 */

const REDIRECT_PATH = "/api/auth/google/callback";

export function googleConfigured() {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

function clientId() {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) throw new Error("GOOGLE_CLIENT_ID is not set.");
  return id;
}

function clientSecret() {
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!secret) throw new Error("GOOGLE_CLIENT_SECRET is not set.");
  return secret;
}

/** Absolute callback URL for the current deployment. */
export function redirectUri(origin: string) {
  return `${origin.replace(/\/+$/, "")}${REDIRECT_PATH}`;
}

export const GOOGLE_SCOPES = ["openid", "email", "profile"].join(" ");

/** Step 1 — where we send the browser to begin consent. */
export function authorizeUrl(origin: string, state: string) {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: GOOGLE_SCOPES,
    state,
    // forces a fresh consent screen; Google still honours an existing grant
    prompt: "select_account",
    access_type: "online",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export type GoogleProfile = { sub: string; email: string; name?: string };

/** Step 2 — exchange the code, then read the identity. */
export async function exchangeCode(
  origin: string,
  code: string,
): Promise<GoogleProfile | null> {
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId(),
        client_secret: clientSecret(),
        redirect_uri: redirectUri(origin),
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!tokenRes.ok) return null;

    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) return null;

    // The ID token is a JWT; rather than hand-rolling verification we use
    // Google's userinfo endpoint over TLS with the access token, which Google
    // only issues to the client that requested it.
    const infoRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!infoRes.ok) return null;

    const info = (await infoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };
    if (!info.sub || !info.email || info.email_verified === false) return null;

    return { sub: info.sub, email: info.email.toLowerCase(), name: info.name };
  } catch {
    return null;
  }
}
