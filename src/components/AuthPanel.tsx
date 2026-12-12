"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { LogIn, UserPlus, AlertCircle } from "lucide-react";
import { GoogleMark } from "./Marks";
import { GoogleSignIn } from "./GoogleSignIn";
import { setToken } from "@/lib/session";

type Mode = "login" | "signup";

const DEMO_EMAIL = "demo@legion.org";

/** Human wording for the reasons Google's callback can bounce back. */
const GOOGLE_ERRORS: Record<string, string> = {
  google_not_configured:
    "Google sign-in is not set up yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then redeploy.",
  cancelled: "You cancelled the Google sign-in. Nothing was changed.",
  state_mismatch:
    "That sign-in link expired or was already used. Please try again.",
  google_rejected:
    "Google did not accept that sign-in. Check that your account's email is verified.",
  access_denied: "Google refused the permission. Try a different Google account.",
};
const DEMO_PASSWORD = "wallpaper";

/**
 * Enter the wall.
 *
 * A soft `router.replace()` would reuse the router cache — the target page was
 * already prefetched while the visitor was still signed out, so the client
 * navigation hands back a stale "reading as a stranger" payload. A full
 * navigation makes the server render the target with the new session cookie.
 */
function enterWall(target: string, message: string) {
  try {
    window.sessionStorage.setItem("kl_entered", message);
  } catch {
    /* private mode — the confirmation is a nicety, not the point */
  }
  window.location.assign(target);
}

function cleanNext(raw: string | undefined) {
  if (!raw) return "/wall";
  // must be an in-app path, never this page, never the root redirect
  if (!raw.startsWith("/") || raw.startsWith("/enter") || raw === "/") return "/wall";
  return raw;
}

export function AuthPanel({ next }: { next?: string }) {
  const dest = cleanNext(next);
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  // which sign-in providers this deployment has credentials for
  const [providers, setProviders] = useState<{ firebase: boolean; google: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => {
      fetch("/api/auth/providers")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (alive && d) setProviders({ firebase: !!d.firebase, google: !!d.google });
        })
        .catch(() => undefined);
    }, 0);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, []);

  // Google redirects back to /enter?error=... when something went wrong
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reason = new URLSearchParams(window.location.search).get("error");
    if (!reason) return;

    // deferred so this effect never calls setState synchronously
    const t = window.setTimeout(() => {
      setError(GOOGLE_ERRORS[reason] ?? "Google sign-in did not complete. Please try again.");
      if (window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname);
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  function switchMode(m: Mode) {
    if (m === mode) return;
    setMode(m);
    setError("");
    // never carry the demo credentials into a brand-new account form — signing
    // up with them just collides with the seeded demo member
    if (m === "signup") {
      setEmail("");
      setPassword("");
      setHandle("");
    } else {
      setEmail(DEMO_EMAIL);
      setPassword(DEMO_PASSWORD);
      setHandle("");
    }
  }

  /** Our own checks, so every failure explains itself instead of being blocked silently by the browser. */
  function validate(): string {
    if (!email.trim()) return "Enter your email address.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return "That email address does not look complete.";
    if (!password) return "Enter your password.";
    if (mode === "signup" && password.length < 8)
      return "Passwords need at least 8 characters.";
    if (mode === "signup" && handle.trim() && handle.trim().length < 3)
      return "Handles need at least 3 characters — or leave it blank and we will pick one.";
    return "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || done) return;

    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, handle: handle.trim() }),
      });

      const raw = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        throw new Error(
          res.ok
            ? "The wall sent back something unreadable. Please try again."
            : `The wall returned an error (${res.status}). Please try again.`,
        );
      }

      if (!res.ok) {
        throw new Error(
          typeof data.error === "string" && data.error
            ? data.error
            : `Could not sign you in (${res.status}).`,
        );
      }

      // keep the session token client-side too — cookies can be blocked in
      // sandboxed frames, and the header is what keeps tabs signed in
      if (typeof data.token === "string") setToken(data.token);
      setDone(true);
      enterWall(dest, mode === "login" ? "Welcome back to the wall." : "You are on the wall.");
    } catch (err) {
      if (err instanceof TypeError) {
        setError("Could not reach the wall. Check your connection and try again.");
      } else {
        setError(err instanceof Error ? err.message : "Could not sign you in.");
      }
      setBusy(false);
    }
  }

  const field =
    "w-full border border-taupe/50 bg-corridor-2 px-3 py-2.5 font-mono text-sm text-paper outline-none transition-colors placeholder:text-taupe focus:border-paper/70";

  if (done) {
    // Only shows if the hard navigation is somehow held up — never a dead end.
    return (
      <div className="border border-pine bg-corridor-2 p-6 text-center">
        <p className="font-display text-3xl uppercase tracking-wide text-paper">
          You are in
        </p>
        <p className="mt-2 font-body text-[1rem] text-taupe-2">
          Taking you to the wall…
        </p>
        <a
          href={dest}
          className="label mt-4 inline-flex bg-stamp px-4 py-3 text-paper transition-colors hover:bg-stamp-dim"
        >
          continue now
        </a>
      </div>
    );
  }

  return (
    <div className="border border-taupe/45 bg-corridor-2">
      <div className="grid grid-cols-2 border-b border-taupe/45">
        {(["login", "signup"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => switchMode(m)}
            aria-pressed={mode === m}
            className={`label relative py-3 transition-colors ${
              mode === m ? "text-paper" : "text-taupe hover:text-taupe-2"
            }`}
          >
            {mode === m && (
              <motion.span
                layoutId="auth-tab"
                className="absolute inset-0 bg-stamp"
                transition={{ type: "spring", stiffness: 520, damping: 38 }}
              />
            )}
            <span className="relative">{m === "login" ? "sign in" : "join the wall"}</span>
          </button>
        ))}
      </div>

      <form onSubmit={submit} noValidate className="space-y-4 p-5 sm:p-6">
        <AnimatePresence initial={false}>
          {mode === "signup" && (
            <motion.label
              key="handle"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="block overflow-hidden"
            >
              <span className="label mb-1.5 block text-taupe-2">
                your anonymous handle <span className="text-taupe">· optional</span>
              </span>
              <div className="flex items-center border border-taupe/50 bg-corridor-2 focus-within:border-paper/70">
                <span className="pl-3 font-mono text-sm text-taupe">@</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="quiet_engine"
                  maxLength={24}
                  className="min-w-0 flex-1 bg-transparent px-1.5 py-2.5 font-mono text-sm text-paper outline-none placeholder:text-taupe"
                />
              </div>
            </motion.label>
          )}
        </AnimatePresence>

        <label className="block">
          <span className="label mb-1.5 block text-taupe-2">email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
            autoComplete="email"
            placeholder="you@example.org"
          />
        </label>

        <label className="block">
          <span className="label mb-1.5 block text-taupe-2">
            password {mode === "signup" && <span className="text-taupe">· 8+ characters</span>}
          </span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={field}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            placeholder={mode === "signup" ? "at least 8 characters" : "your password"}
          />
        </label>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 border border-stamp bg-stamp/15 px-3 py-2.5 font-mono text-xs leading-relaxed text-paper"
          >
            <AlertCircle size={14} className="mt-px shrink-0" />
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="label flex w-full items-center justify-center gap-2 bg-stamp px-4 py-3.5 text-paper transition-colors hover:bg-stamp-dim disabled:cursor-wait disabled:opacity-70"
        >
          {mode === "login" ? <LogIn size={14} /> : <UserPlus size={14} />}
          {busy
            ? "opening the door…"
            : mode === "login"
              ? "enter the wall"
              : "create anonymous account"}
        </button>

        <div className="flex items-center gap-3 pt-1">
          <span className="h-px flex-1 bg-taupe/35" />
          <span className="label text-taupe">or</span>
          <span className="h-px flex-1 bg-taupe/35" />
        </div>

        {/* Firebase when configured, otherwise the raw Google OAuth redirect,
            otherwise nothing — a button that would 503 is worse than absent. */}
        {providers?.firebase ? (
          <GoogleSignIn next={dest} />
        ) : providers?.google ? (
          <a
            href="/api/auth/google"
            className="label flex w-full items-center justify-center gap-2.5 border border-taupe/55 bg-corridor px-4 py-3.5 text-paper transition-colors hover:border-paper/70"
          >
            <GoogleMark />
            continue with google
          </a>
        ) : providers ? (
          <p className="border border-dashed border-taupe/50 px-3 py-2.5 text-center font-mono text-[0.6875rem] leading-relaxed text-taupe">
            Google sign-in is not configured on this deployment.
          </p>
        ) : (
          <div className="skeleton h-[50px] w-full" />
        )}

        <div className="border-t border-taupe/40 pt-3">
          <p className="label text-taupe">
            {mode === "login" ? "demo member, already filled in" : "or try the wall first"}
          </p>
          {mode === "login" ? (
            <p className="mt-1.5 font-mono text-[0.75rem] leading-relaxed text-taupe-2">
              {DEMO_EMAIL} · {DEMO_PASSWORD}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="mt-1.5 font-mono text-[0.75rem] text-taupe-2 underline decoration-taupe underline-offset-4 transition-colors hover:text-paper"
            >
              use the demo member instead →
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
