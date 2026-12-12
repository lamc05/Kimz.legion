"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Search, X } from "lucide-react";
import type { MemberDTO } from "@/lib/queries";
import { stampDate } from "@/lib/format";

export function RollList({ members }: { members: MemberDTO[] }) {
  const [q, setQ] = useState("");

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return members;
    return members.filter(
      (m) =>
        m.handle.toLowerCase().includes(term) ||
        m.carries.some((c) => c.includes(term)) ||
        m.note.toLowerCase().includes(term),
    );
  }, [members, q]);

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center gap-3 border-b border-taupe/35 pb-5">
        <div className="flex min-w-[240px] flex-1 items-center border border-taupe/50 bg-corridor-2 focus-within:border-paper/70">
          <Search size={14} className="ml-3 shrink-0 text-taupe" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="find a handle or something they carry"
            className="w-full bg-transparent px-2.5 py-2.5 font-mono text-xs text-paper outline-none placeholder:text-taupe"
          />
          {q && (
            <button onClick={() => setQ("")} aria-label="Clear" className="mr-3 text-taupe hover:text-paper">
              <X size={13} />
            </button>
          )}
        </div>
        <span className="label text-taupe">
          {q.trim() ? `${visible.length} of ${members.length} on this page` : `${members.length} shown`}
        </span>
      </div>

      {visible.length === 0 ? (
        <div className="slip grain max-w-lg border border-ink/15 p-6">
          <h2 className="font-display text-2xl uppercase text-ink">No one by that name</h2>
          <p className="mt-2 font-body text-[1.0625rem] leading-relaxed text-ink/75">
            Handles are invented, so try a shorter fragment — or a thing someone carries, like
            <em> grief</em> or <em>caregiving</em>.
          </p>
        </div>
      ) : (
        <div className="grid gap-px bg-taupe/30 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((m, i) => (
            <motion.article
              key={m.handle}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.03 }}
              className="flex flex-col bg-corridor-2 p-5 transition-colors hover:bg-corridor-3"
            >
              <div className="flex items-baseline justify-between gap-3">
                <Link
                  href={`/roll/${m.handle}`}
                  className="font-mono text-[0.9375rem] font-medium text-paper transition-colors hover:text-stamp"
                >
                  @{m.handle}
                </Link>
                {m.isYou && <span className="label bg-stamp px-1.5 py-0.5 text-paper">you</span>}
              </div>

              <p className="mt-2 flex-1 font-body text-[0.9375rem] leading-relaxed text-taupe-2">
                {m.note || "No line about themselves. The stories speak instead."}
              </p>

              {m.carries.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {m.carries.map((c) => (
                    <span key={c} className="label border border-taupe/45 px-1.5 py-0.5 text-taupe">
                      {c}
                    </span>
                  ))}
                </div>
              )}

              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-taupe/30 pt-3">
                <Cell n={m.stories} l="slips" />
                <Cell n={m.replies} l="replies" />
                <Cell n={m.heldReceived} l="held" />
              </dl>

              <p className="label mt-3 text-taupe/80">joined {stampDate(m.joinedAt)}</p>
            </motion.article>
          ))}
        </div>
      )}
    </div>
  );
}

function Cell({ n, l }: { n: number; l: string }) {
  return (
    <div>
      <dt className="font-display text-[1.5rem] leading-none text-paper tabular-nums">{n}</dt>
      <dd className="label mt-0.5 text-taupe">{l}</dd>
    </div>
  );
}
