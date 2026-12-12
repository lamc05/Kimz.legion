/**
 * Firebase Authentication support for Sign in with Google.
 *
 * How it works, and where the trust boundary is:
 *
 *   browser ──signInWithPopup──▶ Google
 *      │                              │
 *      └──── Firebase ID token ◀──────┘
 *           │
 *           ▼  POST /api/auth/firebase
 *      server ──verifies with Google──▶ session cookie / token
 *
 * The browser's ID token is **never trusted on its own**. The server replays
 * it to Google's `securetoken` endpoint, which validates the signature, the
 * audience and the expiry, and only then returns the Firebase uid. That uid —
 * not anything the client sent — is what the account is keyed on.
 *
 * Required environment variables (all are safe to expose; Firebase's web
 * config is public by design — the security lives in the token check):
 *
 *   NEXT_PUBLIC_FIREBASE_API_KEY       Firebase → Project settings → Web API Key
 *   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN   e.g. your-app.firebaseapp.com
 *   NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *   NEXT_PUBLIC_FIREBASE_APP_ID
 */

const env = () => ({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
});

export function firebaseConfigured() {
  const c = env();
  return !!(c.apiKey && c.authDomain && c.projectId && c.appId);
}

/** The four public values the browser SDK needs. */
export function publicFirebaseConfig() {
  return env();
}

export type VerifiedFirebaseUser = {
  uid: string;
  email: string | null;
};

/**
 * Verifies an ID token by handing it back to Google.
 *
 * `securetoken` validates the JWT signature, `aud` (the API key) and `iss`
 * (`https://securetoken.google.com/<project>`) before answering, so the uid it
 * returns is authoritative. The accompanying `id_token` was minted by Google
 * in exchange for that validated assertion, so its payload claims — used here
 * only for email linking — are trustworthy; they are never used as identity.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
): Promise<VerifiedFirebaseUser | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey || !idToken) return null;

  try {
    const res = await fetch(
      `https://securetoken.googleapis.com/v1/securetoken?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
          assertion: idToken,
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      user_id?: string;
      id_token?: string;
      project_id?: string;
    };
    if (!data.user_id) return null;

    return { uid: data.user_id, email: extractEmail(data.id_token) };
  } catch {
    return null;
  }
}

/** Reads the `email` claim out of a Google-minted id_token payload. */
function extractEmail(idToken?: string): string | null {
  if (!idToken) return null;
  const parts = idToken.split(".");
  if (parts.length < 2) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"),
    ) as { email?: string; email_verified?: boolean };
    if (!payload.email || payload.email_verified === false) return null;
    return payload.email.toLowerCase();
  } catch {
    return null;
  }
}
