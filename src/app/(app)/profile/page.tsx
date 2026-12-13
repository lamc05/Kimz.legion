"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ProfileForm } from "@/components/ProfileForm";
import { api, useSession } from "@/lib/session";
import { gateToEnter } from "@/components/gate";

type Profile = { handle: string; carries: string[]; note: string; email: string; joinedAt: string };

export default function ProfilePage() {
  const router = useRouter();
  const { status } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "out") {
      gateToEnter(router, "/profile", "Sign in to see your profile.");
      return;
    }
    let alive = true;
    api("/api/profile")
      .then(async (r) => {
        if (!alive) return;
        if (!r.ok) throw new Error();
        setProfile((await r.json()) as Profile);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [status, router]);

  return (
    <div>
      <div className="mb-10 grid gap-6 border-b border-taupe/35 pb-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <div>
          <p className="label text-stamp">anonymous, not invisible</p>
          <h1 className="mt-3 font-display text-[3.2rem] uppercase leading-[0.86] tracking-[0.01em] text-paper sm:text-[4.6rem]">
            Profile
          </h1>
        </div>
        <p className="font-body text-[1.0625rem] leading-relaxed text-taupe-2 lg:pb-2">
          A handle, a handful of things you carry, and a record of what you have given the wall.
          That is the entire identity here.
        </p>
      </div>

      {!profile && !error ? (
        <div className="space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-24 w-full" />
          ))}
        </div>
      ) : error || !profile ? (
        <div className="border border-taupe/40 bg-corridor-2 p-6">
          <p className="font-body text-[1.0625rem] text-taupe-2">
            {offline
              ? "You are offline. The wall needs a connection to view your profile."
              : "The wall would not answer just now."}
          </p>
          <button
            onClick={() => {
              setError(false);
              setOffline(false);
              setProfile(null);
            }}
            className="label mt-4 bg-ink px-3 py-2 text-paper transition-colors hover:bg-stamp"
          >
            try again
          </button>
        </div>
      ) : (
        <ProfileForm initial={profile} />
      )}
    </div>
  );
}
