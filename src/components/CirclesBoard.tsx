"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Check, Plus, Users } from "lucide-react";
import type { CircleDTO } from "@/lib/queries";
import { timeAgo } from "@/lib/format";
import { api, useSession } from "@/lib/session";
import { gateToEnter } from "./gate";
import { toast } from "./toast";

export function JoinButton({
  circleId,
  joined: initial,
  memberCount: initialCount,
  size = "md",
  nextPath = "/circles",
}: {
  circleId: string;
  joined: boolean;
  memberCount: number;
  size?: "md" | "sm";
  nextPath?: string;
}) {
  const [joined, setJoined] = useState(initial);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { status } = useSession();
  const authed = status === "in";

  async function toggle() {
    if (!authed) {
      gateToEnter(router, nextPath, "Sign in to join a circle.");
      return;
    }
    if (busy) return;
    const prevJoined = joined;
    const prevCount = count;
    setJoined(!prevJoined);
    setCount(prevCount + (prevJoined ? -1 : 1));
    setBusy(true);
    try {
      const res = await api(`/api/circles/${circleId}/join`, { method: "POST" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setJoined(data.joined);
      setCount(data.memberCount);
      toast(data.joined ? "You are in. Nobody will know your name." : "You left the circle.");
      router.refresh();
    } catch {
      setJoined(prevJoined);
      setCount(prevCount);
      toast("Could not update your membership.", "alert");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={toggle}
      aria-pressed={joined}
      disabled={busy}
      className={`label flex shrink-0 items-center gap-1.5 border px-3 py-2 transition-colors disabled:opacity-60 ${
        joined
          ? "border-pine bg-pine/20 text-pine"
          : "border-stamp bg-stamp text-paper hover:bg-stamp-dim"
      } ${size === "sm" ? "px-2.5 py-1.5" : ""}`}
    >
      {joined ? <Check size={13} strokeWidth={2.4} /> : <Plus size={13} strokeWidth={2.4} />}
      {joined ? "joined" : "join"}
      <span className="ml-1 font-mono text-[0.6875rem] tabular-nums opacity-80">{count}</span>
    </button>
  );
}

export function CirclesBoard({
  circles,
  nextPath = "/circles",
}: {
  circles: CircleDTO[];
  nextPath?: string;
}) {
  const { status } = useSession();
  const authed = status === "in";
  const mine = circles.filter((c) => c.joined);
  const others = circles.filter((c) => !c.joined);

  return (
    <div className="space-y-14">
      {authed && (
        <CircleGroup
          label="your circles"
          list={mine}
          empty="You have not joined a circle yet."
          nextPath={nextPath}
        />
      )}
      <CircleGroup
        label={authed ? "open to you" : "the rooms on the wall"}
        list={others}
        empty={
          authed
            ? "Every circle is already yours."
            : "Every circle is listed here. Sign in to join one."
        }
        nextPath={nextPath}
      />
    </div>
  );
}

function CircleGroup({
  label,
  list,
  empty,
  nextPath,
}: {
  label: string;
  list: CircleDTO[];
  empty: string;
  nextPath: string;
}) {
  return (
    <section>
      <div className="mb-5 flex items-baseline gap-3 border-b border-taupe/35 pb-3">
        <span className="label text-stamp">{label}</span>
        <span className="font-mono text-xs text-taupe tabular-nums">{list.length}</span>
      </div>

      {list.length === 0 ? (
        <p className="font-body text-[1.0625rem] italic text-taupe">{empty}</p>
      ) : (
        <div className="grid gap-px bg-taupe/30 sm:grid-cols-2">
          {list.map((c, i) => (
            <motion.article
              key={c.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 6) * 0.04 }}
              className="group flex flex-col bg-corridor-2 p-5 transition-colors hover:bg-corridor-3"
            >
              <div className="flex items-start justify-between gap-3">
                <Link href={`/circles/${c.slug}`} className="min-w-0">
                  <h3 className="font-display text-[1.7rem] uppercase leading-[0.95] tracking-wide text-paper transition-colors group-hover:text-stamp">
                    {c.name}
                  </h3>
                </Link>
                <JoinButton
                  circleId={c.id}
                  joined={c.joined}
                  memberCount={c.memberCount}
                  size="sm"
                  nextPath={nextPath}
                />
              </div>

              <p className="mt-3 flex-1 font-body text-[1rem] leading-relaxed text-taupe-2">
                {c.blurb}
              </p>

              <p className="mt-4 border-l-2 border-stamp/70 pl-3 font-body text-[0.9375rem] italic text-taupe">
                {c.rule}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-taupe/30 pt-3">
                <span className="label flex items-center gap-1.5 text-taupe">
                  <Users size={12} /> {c.memberCount} members
                </span>
                <span className="label text-taupe">{c.postCount} slips</span>
                <span className="label text-taupe/80">
                  {c.lastActivity ? `last ${timeAgo(c.lastActivity)}` : "nothing pinned yet"}
                </span>
              </div>
            </motion.article>
          ))}
        </div>
      )}
    </section>
  );
}
