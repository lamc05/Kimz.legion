"use client";

import { useEffect, useState } from "react";

const KEY = "kl_token";

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string) {
  try {
    window.localStorage.setItem(KEY, token);
  } catch {
    /* storage disabled — the cookie is still doing its job */
  }
}

export function clearToken() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Every client request carries the session token in a header as well as the
 * cookie. Where the browser happily sends cookies nothing changes; where it
 * cannot (sandboxed frames, cookie blocking) the header is what keeps the
 * member signed in across tabs.
 */
export async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("x-session-token", token);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(path, { ...init, headers, credentials: "same-origin" });
}

export type SessionState = {
  status: "loading" | "in" | "out";
  handle: string | null;
  refresh: () => void;
};

/**
 * Single source of truth for "am I signed in?" on the client.
 *
 * The token in storage is only a hint — it is validated against the database
 * before any UI claims the member is signed in.
 */
export function useSession(
  /** Server-resolved handle, when the request already carried a valid session. */
  initialHandle?: string | null,
): SessionState {
  const [tick, setTick] = useState(0);
  // Start from what the server already proved, so the first paint is right and
  // there is no flash of "reading as a stranger" for someone who is signed in.
  const [status, setStatus] = useState<SessionState["status"]>(
    initialHandle ? "in" : "loading",
  );
  const [handle, setHandle] = useState<string | null>(initialHandle ?? null);

  useEffect(() => {
    let alive = true;
    const token = getToken();
    if (!token) {
      // no token in storage: still resolve asynchronously so this effect never
      // calls setState synchronously (React will warn about cascading renders)
      const t = window.setTimeout(() => {
        setStatus("out");
        setHandle(null);
      }, 0);
      return () => window.clearTimeout(t);
    }
    api("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { handle?: string } | null) => {
        if (!alive) return;
        if (data?.handle) {
          setHandle(data.handle);
          setStatus("in");
        } else {
          clearToken();
          setStatus("out");
          setHandle(null);
        }
      })
      .catch(() => {
        if (!alive) return;
        setStatus("out");
        setHandle(null);
      });
    return () => {
      alive = false;
    };
  }, [tick]);

  return { status, handle, refresh: () => setTick((t) => t + 1) };
}
