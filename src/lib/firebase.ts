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
export type VerifyFailure =
  | { ok: true; user: VerifiedFirebaseUser }
  | { ok: false; code: string; detail?: string };

export async function verifyFirebaseIdToken(
  idToken: string,
): Promise<VerifyFailure> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    return { ok: false, code: "not_configured" };
  }
  if (!idToken) {
    return { ok: false, code: "missing_token" };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(20_000),
      },
    );

    const body = await res.text();

    if (!res.ok) {
      let message = `http ${res.status}`;
      try {
        message = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? message;
      } catch {
        message = `http ${res.status} ${body.slice(0, 80)}`;
      }
      return { ok: false, code: "rejected", detail: message };
    }

    let data: {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    try {
      data = JSON.parse(body);
    } catch {
      // a truncated or non-JSON answer is a provider failure, not a bad token
      return { ok: false, code: "malformed", detail: body.slice(0, 120) };
    }

    const account = data.users?.[0];
    if (!account?.localId) {
      return { ok: false, code: "no_account", detail: body.slice(0, 120) };
    }
    // a Google sign-in always carries a verified email, so an unverified one
    // means the token is for a bare password account rather than a Google
    // identity — refuse it rather than link to an address nobody confirmed
    if (account.email && account.emailVerified === false) {
      return { ok: false, code: "email_unverified" };
    }

    return {
      ok: true,
      user: {
        uid: account.localId,
        email: account.email ? account.email.toLowerCase() : null,
      },
    };
  } catch (err) {
    console.log("[firebase-debug] fetch threw:", (err as Error).name, (err as Error).message.slice(0, 150),
      "cause:", JSON.stringify((err as { cause?: unknown })?.cause ?? null).slice(0, 150));
    return {
      ok: false,
      code: "network",
      detail: err instanceof Error ? err.message.slice(0, 120) : undefined,
    };
  }
}
