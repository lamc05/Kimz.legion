"use client";

import { useEffect, useState } from "react";
import { GoogleMark } from "./Marks";

type Config = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
};

/** Human wording for the errors the Firebase SDK can throw. */
const FIREBASE_ERRORS: Record<string, string> = {
  "auth/unauthorized-domain":
    "This domain is not authorised in Firebase. In the Firebase console go to Authentication → Settings → Authorized domains and add this domain, then reload.",
  "auth/operation-not-allowed":
    "The Google provider is not enabled. In the Firebase console go to Authentication → Sign-in method → Google → Enable, then reload.",
  "auth/popup-blocked":
    "The browser blocked the pop-up window. Use the redirect button below instead.",
  "auth/popup-closed-by-user": "The Google window was closed before finishing.",
  "auth/cancelled-popup-request": "Another sign-in was already in progress.",
  "auth/network-request-failed": "Could not reach Google. Check your connection.",
  "auth/internal-error": "Google returned an unexpected error. Please try again.",
};

/**
 * Sign in with Google, through Firebase.
 *
 * Two strategies, chosen automatically:
 *
 *   1. A pop-up, which keeps the visitor on the page. Blocked by browsers
 *      when the page is inside an iframe, or when a blocker is running.
 *   2. A full-page redirect, which always works but leaves the page.
 *
 * A failed pop-up is caught and the redirect is used instead, so neither
 * failure mode is a dead end. The ID token is then sent to our server, which
 * verifies it with Google before issuing a session — the browser's own claims
 * are never trusted.
 */
export function GoogleSignIn({ next = "/wall" }: { next?: string }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [useRedirect, setUseRedirect] = useState(false);

  const dest = next.startsWith("/") && !next.startsWith("/enter") && next !== "/" ? next : "/wall";

  // Ask the server which providers are configured on mount, so the button
  // renders rather than a skeleton. Only public values come back.
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => {
      fetch("/api/auth/providers")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!alive) return;
          setReady(true);
          setConfig(data?.firebase && data?.config ? (data.config as Config) : null);
        })
        .catch(() => {
          if (alive) setReady(true);
        });
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, []);

  // If the visitor came back from a redirect, complete the sign-in here.
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(async () => {
      if (!config) return;
      try {
        const { initializeApp, getApps, getApp } = await import("firebase/app");
        const { getAuth, getRedirectResult } = await import("firebase/auth");
        const app = getApps().length ? getApp() : initializeApp(config);
        const auth = getAuth(app);

        const result = await getRedirectResult(auth);
        if (!alive || !result) return; // no redirect in progress
        await finish(result.user);
      } catch (err) {
        if (alive) {
          setError(explain(err));
          setBusy(false);
        }
      }
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  function explain(err: unknown): string {
    const code = (err as { code?: string })?.code ?? "";
    if (FIREBASE_ERRORS[code]) return FIREBASE_ERRORS[code];
    const message = err instanceof Error ? err.message : "";
    return message || "Google sign-in did not complete. Please try again.";
  }

  async function finish(user: { getIdToken: () => Promise<string> }) {
    const idToken = await user.getIdToken();
    const res = await fetch("/api/auth/firebase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, next: dest }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(String(data.error ?? "The wall refused that sign-in."));

    try {
      window.sessionStorage.setItem("kl_entered", "Signed in with Google.");
    } catch {
      /* private mode */
    }
    window.location.assign(dest);
  }

  async function signIn(strategy: "popup" | "redirect") {
    if (busy) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setError("You are offline. Google sign-in needs a connection.");
      return;
    }
    setBusy(true);
    setError("");

    try {
      if (!config) {
        throw new Error(
          "Google sign-in is not configured on this deployment. Set the NEXT_PUBLIC_FIREBASE_* variables, then redeploy.",
        );
      }

      const { initializeApp, getApps, getApp } = await import("firebase/app");
      const { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect } =
        await import("firebase/auth");

      const app = getApps().length ? getApp() : initializeApp(config);
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });

      try {
        const result =
          strategy === "popup"
            ? await signInWithPopup(auth, provider)
            : await signInWithRedirect(auth, provider);

        if (strategy === "popup") await finish(result.user);
        // for redirect the page reloads and the second effect above finishes
      } catch (err) {
        const code = (err as { code?: string })?.code ?? "";

        // pop-up blocked: fall back to the redirect automatically
        if (
          strategy === "popup" &&
          ["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/cancelled-popup-request"].includes(code)
        ) {
          setUseRedirect(true);
          setBusy(false);
          await signIn("redirect");
          return;
        }

        await auth.signOut().catch(() => undefined);
        throw err;
      }
    } catch (err) {
      setError(explain(err));
      setBusy(false);
    }
  }

  if (!ready) {
    return <div className="skeleton h-[50px] w-full" />;
  }

  if (!config) {
    return (
      <p className="border border-dashed border-taupe/50 px-3 py-2.5 text-center font-mono text-[0.6875rem] leading-relaxed text-taupe">
        Google sign-in is not configured on this deployment.
      </p>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => signIn(useRedirect ? "redirect" : "popup")}
        disabled={busy}
        className="label flex w-full items-center justify-center gap-2.5 border border-taupe/55 bg-corridor px-4 py-3.5 text-paper transition-colors hover:border-paper/70 disabled:opacity-60"
      >
        <GoogleMark />
        {busy ? "opening google…" : "continue with google"}
      </button>

      {error && (
        <div className="mt-2 border border-stamp bg-stamp/15 px-3 py-2 font-mono text-[0.75rem] leading-relaxed text-paper">
          <p>{error}</p>
          {error.includes("Authorised") || error.includes("authorized") || error.includes("pop-up") ? (
            <button
              type="button"
              onClick={() => {
                setError("");
                signIn("redirect");
              }}
              className="mt-2 underline decoration-taupe underline-offset-4 hover:text-paper"
            >
              try the redirect instead →
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
