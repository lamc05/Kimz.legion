"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Route-level error boundary.
 *
 * The wall is deliberately resilient: a failed page must never leave the
 * visitor staring at a blank document, and the error itself must not leak
 * stack traces or SQL to the browser.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // surfaced to monitoring if any is attached later
    console.error("[kimz-legion] route error", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center bg-corridor px-5 py-14 sm:px-10">
      <div className="mx-auto w-full max-w-2xl">
        <p className="label text-stamp">something on the wall gave way</p>
        <h1 className="mt-4 font-display text-[3.4rem] uppercase leading-[0.86] tracking-[0.01em] text-paper sm:text-[5rem]">
          We could not
          <br />
          read that one
        </h1>
        <p className="mt-5 max-w-lg font-body text-[1.125rem] leading-relaxed text-taupe-2">
          That is on us, not on you. Your session is still intact and nothing you wrote has been
          lost — try the page again.
        </p>
        {error.digest && (
          <p className="mt-4 font-mono text-[0.6875rem] text-taupe/70">
            reference {error.digest}
          </p>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            onClick={reset}
            className="label bg-stamp px-4 py-3 text-paper transition-colors hover:bg-stamp-dim"
          >
            try again
          </button>
          <Link
            href="/wall"
            className="label border border-taupe/50 px-4 py-3 text-taupe-2 transition-colors hover:border-paper/70 hover:text-paper"
          >
            back to the wall
          </Link>
        </div>
      </div>
    </div>
  );
}
