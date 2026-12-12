"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GoogleMark } from "./Marks";
import { toast } from "./toast";

type Config = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
};

/**
 * Sign in with Google, through Firebase.
 *
 * The Firebase SDK is imported on demand so the ~200 kB auth bundle never
 * reaches a visitor who only wants to read the wall. After the popup returns,
 * the ID token goes to our server — which verifies it with Google before
 * issuing a session — and only then do we navigate.
 */
export function GoogleSignIn({ next = "/wall" }: { next?: string }) {
  const router = useRouter();
  const [config, setConfig] = useState<Config | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const dest = next.startsWith("/") && !next.startsWith("/enter") && next !== "/" ? next : "/wall";

  // Ask the server what is configured as soon as the component mounts, so the
  // button renders instead of a skeleton. Only the public four values come
  // back — nothing secret — and the Firebase SDK itself is still loaded on
  // demand at click time.
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => {
      fetch("/api/auth/providers")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!alive) return;
          setChecked(true);
          setConfig(data?.firebase && data?.config ? (data.config as Config) : null);
        })
        .catch(() => {
          if (alive) setChecked(true);
        });
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, []);

  async function signIn() {
    if (busy) return;
    setBusy(true);
    setError("");

    try {
      const cfg = config;
      if (!cfg) {
        throw new Error(
          "Google sign-in is not configured on this deployment. Set the NEXT_PUBLIC_FIREBASE_* variables, then redeploy.",
        );
      }

      // Firebase SDK, loaded only now
      const { initializeApp, getApps, getApp } = await import("firebase/app");
      const { getAuth, GoogleAuthProvider, signInWithPopup, signOut } = await import(
        "firebase/auth"
      );

      const app = getApps().length ? getApp() : initializeApp(cfg);
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });

      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();

      const res = await fetch("/api/auth/firebase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, next: dest }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // clear the popup's session so the next attempt is a clean consent
        await signOut(auth).catch(() => undefined);
        const code = data.code ? ` [${data.code}]` : "";
        throw new Error(`${String(data.error ?? "Google sign-in was refused.")}${code}`);
      }

      // navigate with a full load so the server renders with the new session
      try {
        window.sessionStorage.setItem("kl_entered", "Signed in with Google.");
      } catch {
        /* private mode */
      }
      window.location.assign(dest);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Google sign-in was cancelled or blocked by the browser.";
      setError(message);
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={signIn}
        disabled={busy}
        className="label flex w-full items-center justify-center gap-2.5 border border-taupe/55 bg-corridor px-4 py-3.5 text-paper transition-colors hover:border-paper/70 disabled:opacity-60"
      >
        <GoogleMark />
        {busy ? "opening google…" : "continue with google"}
      </button>

      {error && (
        <p className="mt-2 border border-stamp bg-stamp/15 px-3 py-2 font-mono text-[0.75rem] leading-relaxed text-paper">
          {error}
        </p>
      )}
    </div>
  );
}
