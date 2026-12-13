"use client";

import { useEffect, useState } from "react";

/**
 * Registers the service worker and surfaces an install prompt.
 *
 * Kept deliberately small and non-blocking: the wall is a reading surface
 * first, so nothing here runs work before the page is usable. The install
 * button only appears once the browser has decided the app is installable —
 * it cannot be forced, so showing it before then would be a dead button.
 */
export function AppBootstrap() {
  const [promptEvent, setPromptEvent] = useState<any>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    // service worker — only over https and only in a secure context
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => undefined);
    }

    // was already installed in a previous session? deferred so this effect
    // never calls setState synchronously
    const t = window.setTimeout(() => {
      try {
        if (window.matchMedia("(display-mode: standalone)").matches) {
          setInstalled(true);
        }
      } catch {
        /* no display-mode support */
      }
    }, 0);

    const onPrompt = (e: Event) => {
      // prevent the browser's own banner so we can show our own button
      e.preventDefault();
      setPromptEvent(e);
    };

    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) return;
    promptEvent.prompt();
    try {
      await promptEvent.userChoice;
    } catch {
      /* dismissed */
    }
    setPromptEvent(null);
  }

  if (installed || !promptEvent) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 border border-taupe/50 bg-corridor-2 px-4 py-3 shadow-[0_10px_30px_rgba(0,0,0,.6)]">
      <p className="label text-taupe-2">install the wall on your device</p>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={install}
          className="label bg-stamp px-3 py-2 text-paper transition-colors hover:bg-stamp-dim"
        >
          install
        </button>
        <button
          type="button"
          onClick={() => setPromptEvent(null)}
          className="label text-taupe hover:text-paper"
        >
          not now
        </button>
      </div>
    </div>
  );
}
