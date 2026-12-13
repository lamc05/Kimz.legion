"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PostDTO } from "@/lib/queries";
import { api, useSession } from "@/lib/session";
import { Feed } from "./Feed";
import { gateToEnter } from "./gate";

/**
 * Shared loader for the member-only pages.
 *
 * Data comes from the API with the session token in a header, so the page works
 * whether or not the browser is willing to send cookies. Without a valid
 * session it sends the visitor to the members entrance, remembering where they
 * were going.
 */
export function MemberFeed({
  scope,
  heading,
  nextPath,
  title,
  kicker,
  blurb,
  stats,
  emptyAction,
}: {
  scope: "mine" | "saved";
  heading: string;
  nextPath: string;
  title: string;
  kicker: string;
  blurb?: string;
  stats?: { label: string; value: number }[];
  emptyAction?: React.ReactNode;
}) {
  const router = useRouter();
  const { status } = useSession();
  const [posts, setPosts] = useState<PostDTO[] | null>(null);
  const [error, setError] = useState(false);
  const [offline, setOffline] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "out") {
      const t = window.setTimeout(() => {
        setChecked(true);
        gateToEnter(router, nextPath, "Sign in to see that page.");
      }, 0);
      return () => window.clearTimeout(t);
    }
    let alive = true;
    const t = window.setTimeout(() => setChecked(true), 0);
    api(`/api/posts?scope=${scope}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        if (alive) setPosts((d.posts ?? []) as PostDTO[]);
      })
      .catch(() => {
        if (!alive) return;
        // an offline device fails differently from a server error
        setOffline(typeof navigator !== "undefined" && navigator.onLine === false);
        setError(true);
        setPosts([]);
      });
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [status, scope, nextPath, router]);

  function update(id: string, next: PostDTO | null) {
    setPosts((prev) =>
      next
        ? (prev?.map((p) => (p.id === id ? next : p)) ?? null)
        : (prev?.filter((p) => p.id !== id) ?? null),
    );
  }

  return (
    <div>
      <div className="mb-10 grid gap-6 border-b border-taupe/35 pb-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <div>
          <p className="label text-stamp">{kicker}</p>
          <h1 className="mt-3 font-display text-[3.2rem] uppercase leading-[0.86] tracking-[0.01em] text-paper sm:text-[4.6rem]">
            {title}
          </h1>
        </div>
        {stats ? (
          <div className="flex flex-wrap gap-6 lg:justify-end lg:pb-2">
            {stats.map((s) => (
              <div key={s.label}>
                <p className="font-display text-[2.6rem] leading-none text-paper tabular-nums">
                  {s.value}
                </p>
                <p className="label mt-1 text-taupe">{s.label}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="font-body text-[1.0625rem] leading-relaxed text-taupe-2 lg:pb-2">{blurb}</p>
        )}
      </div>

      {!checked || posts === null ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-32 w-full" />
          ))}
        </div>
      ) : error ? (
        <div className="border border-taupe/40 bg-corridor-2 p-6">
          <p className="font-body text-[1.0625rem] text-taupe-2">
            {offline
              ? "You are offline. The wall needs a connection to load your stories — they will be here when you are back."
              : "The wall would not answer just now."}
          </p>
          <button
            onClick={() => {
              setError(false);
              setOffline(false);
              setPosts(null);
            }}
            className="label mt-4 bg-ink px-3 py-2 text-paper transition-colors hover:bg-stamp"
          >
            try again
          </button>
        </div>
      ) : (
        <Feed
          initial={posts}
          scope="mine"
          heading={heading}
          nextPath={nextPath}
          emptyAction={
            emptyAction ?? (
              <Link
                href="/wall"
                className="label bg-ink px-3 py-2 text-paper transition-colors hover:bg-stamp"
              >
                back to the wall
              </Link>
            )
          }
        />
      )}
    </div>
  );
}
