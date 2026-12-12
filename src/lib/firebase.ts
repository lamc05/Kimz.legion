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
 *      server ──accounts:lookup──▶ Google validates the token
 *           │
 *           ▼  session cookie / token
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
 * `accounts:lookup` validates the JWT signature, the audience (this project's
 * API key) and the expiry before answering, so the `localId` it returns is
 * authoritative — it, and nothing the browser claimed, keys the account. The
 * email comes back from the same verified response and is used only for
 * linking an existing password account, never as identity.
 *
 * Deliberately not `securetoken.googleapis.com/v1/securetoken`: that is a
 * token *refresh* endpoint and answers 404 HTML to a verification request,
 * which silently failed every sign-in.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
): Promise<VerifiedFirebaseUser | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey || !idToken) return null;

  try {
    // `accounts:lookup` is Google's documented way to validate an ID token
    // without the Admin SDK: it checks the signature, the audience (the API
    // key) and the expiry, and answers with the account it belongs to.
    //
    // NB: `securetoken.googleapis.com/v1/securetoken` returns 404 HTML — it
    // is a token *refresh* endpoint, not a verifier, and using it here is
    // what made every sign-in fail with "could not verify".
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };

    const account = data.users?.[0];
    if (!account?.localId) return null;
    // an unverified email must never be used to link accounts
    if (account.email && account.emailVerified === false) return null;

    return {
      uid: account.localId,
      email: account.email ? account.email.toLowerCase() : null,
    };
  } catch {
    return null;
  }
}
