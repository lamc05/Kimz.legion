"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Save } from "lucide-react";
import { ALL_CARRIES } from "@/lib/format";
import { toast } from "./toast";
import { api } from "@/lib/session";

type Profile = { handle: string; carries: string[]; note: string; email: string; joinedAt: string };
type Stats = {
  stories: number;
  replies: number;
  heldReceived: number;
  heldGiven: number;
  circles: number;
  circleTotal: number;
  members: number;
};

export function ProfileForm({ initial }: { initial: Profile }) {
  const router = useRouter();
  const [handle, setHandle] = useState(initial.handle);
  const [carries, setCarries] = useState<string[]>(initial.carries);
  const [note, setNote] = useState(initial.note);
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsError, setStatsError] = useState(false);

  useEffect(() => {
    let alive = true;
    api("/api/stats")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Stats) => alive && setStats(d))
      .catch(() => alive && setStatsError(true));
    return () => {
      alive = false;
    };
  }, []);

  function toggle(c: string) {
    setCarries((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : prev.length >= 8 ? prev : [...prev, c],
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      toast("You are offline. Changes cannot be saved without a connection.", "alert");
      return;
    }
    setSaving(true);
    try {
      const res = await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ handle, carries, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save.");
      toast("Profile updated.");
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save.", "alert");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr]">
      <form onSubmit={save} className="relative pl-10 sm:pl-16 md:pl-20">
        <div aria-hidden className="absolute inset-y-0 left-10 w-px bg-gradient-to-b from-taupe/60 to-taupe/15 sm:left-16 md:left-20" />
        <span
          aria-hidden
          className="absolute -left-10 top-1 w-10 pr-2 text-right font-mono text-[0.6875rem] text-taupe/80 sm:-left-16 sm:w-16 sm:pr-4 md:-left-20 md:w-20"
        >
          ID
        </span>

        <div className="slip grain border border-ink/15 px-4 py-6 sm:px-7 sm:py-7">
          <p className="label border-b border-ink/20 pb-3 text-ink/50">your anonymous handle</p>
          <div className="mt-4 flex items-center gap-2 border border-ink/30 bg-paper-2/60 px-3">
            <span className="font-mono text-lg text-ink/50">@</span>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              maxLength={24}
              className="min-w-0 flex-1 bg-transparent py-2.5 font-mono text-lg text-ink outline-none"
            />
          </div>
          <p className="mt-2 font-mono text-[0.6875rem] leading-relaxed text-ink/50">
            This is everything the wall knows about you. Changing it changes every slip you have
            already posted.
          </p>

          <p className="label mt-7 border-b border-ink/20 pb-3 text-ink/50">
            what you carry · max 8
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {ALL_CARRIES.map((c) => {
              const on = carries.includes(c);
              return (
                <button
                  type="button"
                  key={c}
                  onClick={() => toggle(c)}
                  aria-pressed={on}
                  className={`label flex items-center gap-1.5 border px-2.5 py-1.5 transition-colors ${
                    on
                      ? "border-stamp bg-stamp text-paper"
                      : "border-ink/25 text-ink/60 hover:border-ink/60 hover:text-ink"
                  }`}
                >
                  {on && <Check size={11} strokeWidth={3} />}
                  {c}
                </button>
              );
            })}
          </div>

          <p className="label mt-7 border-b border-ink/20 pb-3 text-ink/50">a line about you</p>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={280}
            placeholder="Optional. Nothing here is searchable by strangers."
            className="mt-4 w-full resize-y border border-ink/30 bg-paper-2/60 px-3 py-2 font-body text-[1.0625rem] leading-relaxed text-ink outline-none placeholder:text-ink/35 focus:border-stamp"
          />

          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-ink/20 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="label flex items-center gap-2 bg-ink px-4 py-3 text-paper transition-colors hover:bg-stamp disabled:opacity-50"
            >
              <Save size={14} /> {saving ? "saving…" : "save changes"}
            </button>
            <span className="label text-ink/45">signed in as {initial.email}</span>
          </div>
        </div>
      </form>

      <aside>
        <p className="label mb-4 border-b border-taupe/35 pb-3 text-stamp">your record</p>

        {!stats && !statsError && (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-16 w-full" />
            ))}
          </div>
        )}

        {statsError && (
          <div className="border border-taupe/40 p-5">
            <p className="font-body text-[1rem] text-taupe-2">The counter is unreachable right now.</p>
          </div>
        )}

        {stats && (
          <div className="grid grid-cols-2 gap-px bg-taupe/30">
            <Cell label="slips posted" value={stats.stories} />
            <Cell label="replies written" value={stats.replies} />
            <Cell label="held by others" value={stats.heldReceived} />
            <Cell label="marks you gave" value={stats.heldGiven} />
            <Cell label="circles joined" value={`${stats.circles}/${stats.circleTotal}`} />
            <Cell label="members on wall" value={stats.members} />
          </div>
        )}

        <div className="mt-6 border border-taupe/40 p-5">
          <p className="label text-taupe">what the wall keeps</p>
          <ul className="mt-3 space-y-2 font-body text-[1rem] leading-relaxed text-taupe-2">
            <li>— your handle, your email, your stories</li>
            <li>— nothing that points at a real person</li>
            <li>— no location, no device, no contacts</li>
            <li>— delete a story and its replies go with it</li>
          </ul>
        </div>

        <p className="mt-6 font-body text-[1rem] italic leading-relaxed text-taupe">
          Member since {new Date(initial.joinedAt).getFullYear()}. Still here, still anonymous.
        </p>
      </aside>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="bg-corridor-2 p-4">
      <p className="font-display text-[2.4rem] leading-none text-paper tabular-nums">{value}</p>
      <p className="label mt-1.5 text-taupe">{label}</p>
    </div>
  );
}
