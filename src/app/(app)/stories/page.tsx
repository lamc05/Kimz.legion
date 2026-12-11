"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MemberFeed } from "@/components/MemberFeed";
import { api } from "@/lib/session";

type Stats = { stories: number; replies: number; heldReceived: number };

export default function StoriesPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    let alive = true;
    api("/api/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Stats | null) => {
        if (alive && d) setStats(d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  return (
    <MemberFeed
      scope="mine"
      heading="Yours"
      nextPath="/stories"
      kicker="everything you have pinned up"
      title="My Stories"
      stats={stats
        ? [
            { label: "slips", value: stats.stories },
            { label: "held by others", value: stats.heldReceived },
            { label: "replies", value: stats.replies },
          ]
        : undefined}
      emptyAction={
        <Link
          href="/compose"
          className="label bg-ink px-3 py-2 text-paper transition-colors hover:bg-stamp"
        >
          write the first one
        </Link>
      }
    />
  );
}
