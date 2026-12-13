"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ComposeForm } from "@/components/ComposeForm";
import { api, useSession } from "@/lib/session";
import { gateToEnter } from "@/components/gate";

type CircleOption = { id: string; name: string; slug: string };

export default function ComposePage() {
  const router = useRouter();
  const { status } = useSession();
  const [handle, setHandle] = useState<string | null>(null);
  const [circles, setCircles] = useState<CircleOption[]>([]);
  const [error, setError] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "out") {
      gateToEnter(router, "/compose", "Sign in to pin something up.");
      return;
    }
    let alive = true;
    Promise.all([api("/api/auth/me"), api("/api/circles?mine=1")])
      .then(async ([me, circlesRes]) => {
        if (!alive) return;
        if (me.ok) setHandle(((await me.json()) as { handle: string }).handle);
        if (circlesRes.ok) {
          const data = (await circlesRes.json()) as {
            circles: { id: string; name: string; slug: string }[];
          };
          setCircles(
            (data.circles ?? []).map((c: { id: string; name: string; slug: string }) => ({
              id: c.id,
              name: c.name,
              slug: c.slug,
            })),
          );
        }
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [status, router]);

  return (
    <div>
      <div className="mb-10 border-b border-taupe/35 pb-8">
        <p className="label text-stamp">no name attached · ever</p>
        <h1 className="mt-3 font-display text-[3.2rem] uppercase leading-[0.86] tracking-[0.01em] text-paper sm:text-[4.6rem]">
          Pin something up
        </h1>
        <p className="mt-4 max-w-2xl font-body text-[1.0625rem] leading-relaxed text-taupe-2">
          Write it the way you would say it at 2am to someone who is not going to flinch. Rough is
          fine. Specific is better. You can edit or take it down afterwards — nothing here is
          carved in.
        </p>
      </div>

      {!handle && !error ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-24 w-full" />
          ))}
        </div>
      ) : error || !handle ? (
        <div className="border border-taupe/40 bg-corridor-2 p-6">
          <p className="font-body text-[1.0625rem] text-taupe-2">
            {offline
              ? "You are offline. The wall needs a connection to write or edit."
              : "The wall would not answer just now."}
          </p>
          <button
            onClick={() => {
              setError(false);
              setOffline(false);
              setHandle(null);
            }}
            className="label mt-4 bg-ink px-3 py-2 text-paper transition-colors hover:bg-stamp"
          >
            try again
          </button>
        </div>
      ) : (
        <ComposeForm circles={circles} handle={handle} />
      )}
    </div>
  );
}
