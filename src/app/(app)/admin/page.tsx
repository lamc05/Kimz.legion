"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Panel, StatCard, StatLink, useJson, Loading, Bar } from "@/components/AdminKit";

type Stats = {
  totals: {
    members: number;
    stories: number;
    replies: number;
    held: number;
    saved: number;
    circles: number;
    memberships: number;
    notices: number;
    adminActions: number;
  };
  window: {
    members24h: number;
    members7d: number;
    members30d: number;
    stories24h: number;
    stories7d: number;
    replies24h: number;
  };
  moderation: { open: number; actioned: number; pendingMedia: number };
  health: { activeSessions24h: number };
  chart: { day: string; posts: number; replies: number }[];
  top: { id: string; title: string; handle: string; held: number; createdAt: string; replyCount: number }[];
  activeMembers: { handle: string; storyCount: number; replyCount: number }[];
  generatedAt: string;
};

export default function AdminOverview() {
  const { data, error, loading, refresh } = useJson<Stats>("/api/admin/stats");

  if (error) return <ErrorState message={error} onRetry={refresh} />;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-taupe/35 pb-4">
        <div>
          <p className="label text-stamp">live from the database</p>
          <h1 className="mt-2 font-display text-[3rem] uppercase leading-none text-paper">
            Overview
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="label text-taupe">
            {data ? `updated ${new Date(data.generatedAt).toLocaleTimeString()}` : "loading…"}
          </span>
          <button
            onClick={refresh}
            className="label border border-taupe/50 px-3 py-2 text-taupe-2 transition-colors hover:border-paper/70 hover:text-paper"
          >
            refresh
          </button>
        </div>
      </header>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Loading rows={4} />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="members"
              value={data!.totals.members}
              sub={`+${data!.window.members24h} today · +${data!.window.members7d} this week`}
            />
            <StatCard
              label="stories"
              value={data!.totals.stories}
              sub={`+${data!.window.stories24h} today`}
            />
            <StatCard
              label="replies"
              value={data!.totals.replies}
              sub={`+${data!.window.replies24h} today`}
            />
            <StatCard
              label="witness marks"
              value={data!.totals.held}
              sub={`${data!.totals.saved} kept by members`}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="open reports"
              value={data!.moderation.open}
              sub={data!.moderation.open ? "needs a decision" : "queue clear"}
              tone={data!.moderation.open > 0 ? "alert" : "good"}
            />
            <StatCard
              label="pending uploads"
              value={data!.moderation.pendingMedia}
              sub={data!.moderation.pendingMedia ? "unattached files" : "none stranded"}
              tone={data!.moderation.pendingMedia > 0 ? "alert" : "good"}
            />
            <StatCard
              label="active sessions"
              value={data!.health.activeSessions24h}
              sub="signed in within 24h"
            />
            <StatCard
              label="admin actions"
              value={data!.totals.adminActions}
              sub="all recorded below"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <Panel title="Activity" meta="last 14 days">
              {data!.chart.length === 0 ? (
                <p className="py-6 text-center font-body text-taupe">Nothing posted in 14 days.</p>
              ) : (
                <>
                  <div className="flex h-40 items-end gap-1.5">
                    {data!.chart.map((d) => {
                      const max = Math.max(
                        1,
                        ...data!.chart.map((x) => Math.max(x.posts, x.replies)),
                      );
                      return (
                        <div
                          key={d.day}
                          className="flex flex-1 flex-col items-center gap-1"
                          title={`${d.day} · ${d.posts} stories · ${d.replies} replies`}
                        >
                          <div className="flex w-full flex-1 items-end justify-center gap-0.5">
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: `${(d.posts / max) * 100}%` }}
                              transition={{ duration: 0.4 }}
                              className="w-1/2 bg-taupe-2"
                            />
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: `${(d.replies / max) * 100}%` }}
                              transition={{ duration: 0.4, delay: 0.05 }}
                              className="w-1/2 bg-stamp"
                            />
                          </div>
                          <span className="font-mono text-[0.5rem] text-taupe">{d.day}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex gap-4">
                    <span className="label flex items-center gap-1.5 text-taupe">
                      <span className="h-2 w-2 bg-taupe-2" /> stories
                    </span>
                    <span className="label flex items-center gap-1.5 text-taupe">
                      <span className="h-2 w-2 bg-stamp" /> replies
                    </span>
                  </div>
                </>
              )}
            </Panel>

            <Panel title="Most held" meta="this week">
              <ul className="space-y-2">
                {data!.top.length === 0 && (
                  <li className="py-4 text-center font-body text-taupe">No stories yet.</li>
                )}
                {data!.top.map((p) => (
                  <li key={p.id} className="border-b border-taupe/30 pb-2 last:border-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <Link
                        href={`/wall#post-${p.id}`}
                        className="truncate font-body text-[0.9375rem] text-paper hover:text-stamp"
                      >
                        {p.title || "Untitled"}
                      </Link>
                      <span className="font-mono text-xs tabular-nums text-stamp">{p.held}</span>
                    </div>
                    <div className="mt-1">
                      <Bar value={p.held} max={data!.top[0]?.held || 1} />
                    </div>
                    <p className="label mt-1 text-taupe">
                      @{p.handle} · {p.replyCount} replies
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel
              title="Moderation"
              action={
                <Link href="/admin/moderation" className="label text-stamp hover:underline">
                  open queue →
                </Link>
              }
            >
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="label text-taupe">open</p>
                  <p className="font-display text-3xl text-stamp tabular-nums">
                    {data!.moderation.open}
                  </p>
                </div>
                <div>
                  <p className="label text-taupe">actioned</p>
                  <p className="font-display text-3xl text-pine tabular-nums">
                    {data!.moderation.actioned}
                  </p>
                </div>
                <div>
                  <p className="label text-taupe">pending files</p>
                  <p className="font-display text-3xl text-paper tabular-nums">
                    {data!.moderation.pendingMedia}
                  </p>
                </div>
              </div>
            </Panel>

            <Panel
              title="Recently active"
              meta="this month"
              action={
                <Link href="/admin/members" className="label text-stamp hover:underline">
                  all members →
                </Link>
              }
            >
              <ul>
                {data!.activeMembers.length === 0 && (
                  <li className="py-4 text-center font-body text-taupe">No new members this month.</li>
                )}
                {data!.activeMembers.map((m) => (
                  <StatLink
                    key={m.handle}
                    href={`/roll/${m.handle}`}
                    label={`@${m.handle}`}
                    value={m.storyCount + m.replyCount}
                  />
                ))}
              </ul>
            </Panel>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Panel title="Shortcuts">
              <div className="space-y-1">
                <StatLink href="/admin/moderation" label="review reports" value={data!.moderation.open} />
                <StatLink href="/admin/content" label="stories" value={data!.totals.stories} />
                <StatLink href="/admin/members" label="members" value={data!.totals.members} />
              </div>
            </Panel>
            <Panel title="Rooms">
              <div className="space-y-1">
                <StatLink href="/admin/circles" label="circles" value={data!.totals.circles} />
                <StatLink href="/circles" label="memberships" value={data!.totals.memberships} />
                <StatLink href="/admin/media" label="uploads" value={data!.totals.saved} />
              </div>
            </Panel>
            <Panel title="Record">
              <div className="space-y-1">
                <StatLink href="/admin/audit" label="admin actions" value={data!.totals.adminActions} />
                <StatLink href="/admin/audit" label="notices issued" value={data!.totals.notices} />
                <StatLink href="/admin/settings" label="flags" value={6} />
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="border border-stamp/60 bg-stamp/10 p-6">
      <p className="label text-stamp">could not load the overview</p>
      <p className="mt-2 font-body text-[1.0625rem] text-paper">{message}</p>
      <button
        onClick={onRetry}
        className="label mt-4 bg-stamp px-3 py-2 text-paper hover:bg-stamp-dim"
      >
        try again
      </button>
    </div>
  );
}
