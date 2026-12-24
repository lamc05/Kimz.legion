"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Panel, StatCard, Empty, Loading, useJson } from "@/components/AdminKit";

type Payload = {
  range: number;
  totals: { views: number; activeDays: number; signups: number };
  bySource: { referrer: string; views: number; signups: number; rate: number }[];
  today: number;
  byDay: { day: string; views: number }[];
  byPath: { path: string; views: number }[];
  byReferrer: { referrer: string; views: number }[];
  community: { members: number; stories: number; replies: number; held: number; openReports: number };
  generatedAt: string;
};

const RANGES = [7, 30, 90];

export default function TrafficPage() {
  const [days, setDays] = useState(30);
  const { data, error, loading, refresh } = useJson<Payload>(`/api/admin/traffic?days=${days}`, [days]);

  if (error) return <p className="border border-stamp bg-stamp/10 p-4 font-body text-paper">{error}</p>;

  const max = Math.max(1, ...(data?.byDay ?? []).map((d) => d.views));
  const maxPath = Math.max(1, ...(data?.byPath ?? []).map((p) => p.views));
  const maxRef = Math.max(1, ...(data?.byReferrer ?? []).map((r) => r.views));
  const avg =
    data && data.totals.activeDays > 0
      ? Math.round(data.totals.views / data.totals.activeDays)
      : 0;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-taupe/35 pb-4">
        <div>
          <p className="label text-stamp">first-party counts · no cookies, no identifiers</p>
          <h1 className="mt-2 font-display text-[3rem] uppercase leading-none text-paper">Traffic</h1>
        </div>
        <div className="flex items-center gap-2">
          {RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setDays(r)}
              className={`label border px-3 py-2 transition-colors ${
                days === r
                  ? "border-paper bg-paper text-ink"
                  : "border-taupe/50 text-taupe-2 hover:border-paper/70"
              }`}
            >
              {r}d
            </button>
          ))}
          <button
            onClick={refresh}
            className="label border border-taupe/50 px-3 py-2 text-taupe-2 hover:border-paper/70 hover:text-paper"
          >
            refresh
          </button>
        </div>
      </header>

      {loading && !data ? (
        <Loading rows={4} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={`page views · ${days}d`}
              value={data!.totals.views}
              sub={`${data!.totals.activeDays} active days`}
            />
            <StatCard label="today" value={data!.today} sub="so far" />
            <StatCard
              label="daily average"
              value={avg}
              sub={avg > 0 ? "per active day" : "no traffic yet"}
              tone={avg > 0 ? "good" : "neutral"}
            />
            <StatCard
              label="sign-ups"
              value={data!.totals.signups}
              sub={
                data!.totals.views > 0
                  ? `${((data!.totals.signups / data!.totals.views) * 100).toFixed(2)}% of views`
                  : "no traffic yet"
              }
              tone={data!.totals.signups > 0 ? "good" : "neutral"}
            />
          </div>

          <Panel title="Daily views" meta={`${data!.byDay.length} days with traffic`}>
            {data!.byDay.length === 0 ? (
              <Empty>
                No visits recorded yet. The counter starts the moment someone opens a public page
                — it has never been on the site before.
              </Empty>
            ) : (
              <>
                <div className="flex h-40 items-end gap-1">
                  {data!.byDay.map((d) => (
                    <div
                      key={d.day}
                      className="flex flex-1 flex-col items-center gap-1"
                      title={`${d.day}: ${d.views} views`}
                    >
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(3, (d.views / max) * 100)}%` }}
                        transition={{ duration: 0.45 }}
                        className="w-full bg-stamp"
                      />
                      <span className="font-mono text-[0.5rem] text-taupe">
                        {d.day.slice(5)}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="label mt-3 text-taupe">
                  peak {max} views on {data!.byDay.find((d) => d.views === max)?.day}
                </p>
              </>
            )}
          </Panel>

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="Where they land">
              {data!.byPath.length === 0 ? (
                <Empty>Nothing recorded yet.</Empty>
              ) : (
                <ul className="space-y-2">
                  {data!.byPath.map((p) => (
                    <li key={p.path} className="flex items-center gap-3">
                      <code className="w-28 shrink-0 font-mono text-[0.75rem] text-paper">
                        {p.path}
                      </code>
                      <div className="h-2 flex-1 bg-corridor">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${(p.views / maxPath) * 100}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-2 bg-taupe-2"
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right font-mono text-[0.75rem] tabular-nums text-taupe">
                        {p.views}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Where they came from">
              {data!.byReferrer.length === 0 ? (
                <Empty>Nothing recorded yet.</Empty>
              ) : (
                <ul className="space-y-2">
                  {data!.byReferrer.map((r) => (
                    <li key={r.referrer} className="flex items-center gap-3">
                      <span className="w-36 shrink-0 truncate font-mono text-[0.75rem] text-paper">
                        {r.referrer}
                      </span>
                      <div className="h-2 flex-1 bg-corridor">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${(r.views / maxRef) * 100}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-2 bg-pine"
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right font-mono text-[0.75rem] tabular-nums text-taupe">
                        {r.views}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <Panel title="What readers do" meta="the numbers that decide whether traffic is worth having">
            <div className="grid gap-4 sm:grid-cols-4">
              <StatCard label="stories" value={data!.community.stories} />
              <StatCard label="replies" value={data!.community.replies} />
              <StatCard label="witness marks" value={data!.community.held} />
              <StatCard
                label="open reports"
                value={data!.community.openReports}
                tone={data!.community.openReports > 0 ? "alert" : "good"}
              />
            </div>
          </Panel>

          <Panel title="Which sources convert" meta="views → sign-ups">
            {!data!.bySource?.length ? (
              <Empty>No sources recorded yet.</Empty>
            ) : (
              <ul className="space-y-2">
                {data!.bySource
                  .filter((r) => r.signups > 0)
                  .map((r) => (
                    <li key={r.referrer} className="flex items-center gap-3">
                      <span className="w-40 shrink-0 truncate font-mono text-[0.75rem] text-paper">
                        {r.referrer}
                      </span>
                      <span className="font-mono text-[0.75rem] tabular-nums text-taupe">
                        {r.signups} joined
                      </span>
                      <span className="label text-pine">{r.rate}%</span>
                    </li>
                  ))}
                {data!.bySource.filter((r) => r.signups > 0).length === 0 && (
                  <li className="font-body text-[0.9375rem] text-taupe">
                    Nobody has joined from a tracked source yet. Share the wall and the referral
                    link will show up here.
                  </li>
                )}
              </ul>
            )}
          </Panel>

          <p className="label text-taupe">
            Collected without cookies, identifiers, user agents or IP addresses. One row per day
            per path — a circulation figure, not a surveillance tool.
          </p>
        </>
      )}
    </div>
  );
}
