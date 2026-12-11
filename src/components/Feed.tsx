"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Search, X, ArrowDownWideNarrow, Flame } from "lucide-react";
import type { PostDTO } from "@/lib/queries";
import { PostSlip } from "./PostSlip";
import { toast } from "./toast";

type Scope = "wall" | "mine" | `circle:${string}`;

export function Feed({
  initial,
  scope,
  heading,
  onTag,
  emptyAction,
  nextPath,
}: {
  initial: PostDTO[];
  scope: Scope;
  heading: string;
  onTag?: (tag: string) => void;
  emptyAction?: React.ReactNode;
  nextPath?: string;
}) {
  const [posts, setPosts] = useState<PostDTO[]>(initial);
  const [sort, setSort] = useState<"latest" | "held">("latest");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = posts;
    if (q) {
      list = list.filter(
        (p) =>
          p.body.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.authorHandle.toLowerCase().includes(q) ||
          p.tags.some((t) => t.includes(q)),
      );
    }
    if (sort === "held") list = [...list].sort((a, b) => b.heldCount - a.heldCount);
    return list;
  }, [posts, sort, query]);

  function update(id: string, next: PostDTO | null) {
    setPosts((prev) => (next ? prev.map((p) => (p.id === id ? next : p)) : prev.filter((p) => p.id !== id)));
  }

  const tags = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => p.tags.forEach((t) => set.add(t)));
    return [...set].sort().slice(0, 10);
  }, [posts]);

  return (
    <div>
      {/* toolbar — hangs off the same rule as the feed */}
      <div className="mb-8 flex flex-col gap-4 border-b border-taupe/35 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label text-taupe">section</p>
          <h2 className="mt-1 font-display text-[2.6rem] uppercase leading-[0.9] tracking-[0.02em] text-paper sm:text-[3.4rem]">
            {heading}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {scope === "wall" && (
            <div className="flex items-center border border-taupe/50 bg-corridor-2 focus-within:border-paper/70">
              <Search size={14} className="ml-2.5 shrink-0 text-taupe" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setSearching(true)}
                placeholder="search the wall"
                className="w-36 bg-transparent px-2 py-2 font-mono text-xs text-paper outline-none placeholder:text-taupe sm:w-48"
              />
              {query && (
                <button onClick={() => setQuery("")} aria-label="Clear search" className="mr-2 text-taupe hover:text-paper">
                  <X size={13} />
                </button>
              )}
            </div>
          )}

          <div className="flex border border-taupe/50">
            <button
              onClick={() => setSort("latest")}
              className={`label flex items-center gap-1.5 px-3 py-2.5 transition-colors ${
                sort === "latest" ? "bg-paper text-ink" : "text-taupe-2 hover:text-paper"
              }`}
            >
              <ArrowDownWideNarrow size={13} /> latest
            </button>
            <button
              onClick={() => setSort("held")}
              className={`label flex items-center gap-1.5 px-3 py-2.5 transition-colors ${
                sort === "held" ? "bg-paper text-ink" : "text-taupe-2 hover:text-paper"
              }`}
            >
              <Flame size={13} /> most held
            </button>
          </div>
        </div>
      </div>

      {tags.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center gap-1.5">
          <span className="label mr-1 text-taupe">tags</span>
          {tags.map((t) => (
            <button
              key={t}
              onClick={() => {
                setQuery(t);
                setSearching(true);
                onTag?.(t);
              }}
              className={`label border px-2 py-1 transition-colors ${
                query === t
                  ? "border-stamp bg-stamp text-paper"
                  : "border-taupe/45 text-taupe-2 hover:border-paper/70 hover:text-paper"
              }`}
            >
              #{t}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyWall
          searching={!!query.trim()}
          scope={scope}
          action={emptyAction}
          onClear={() => {
            setQuery("");
            setSearching(false);
          }}
        />
      ) : (
        <div className="relative pl-10 sm:pl-16 md:pl-20">
          <div
            aria-hidden
            className="absolute inset-y-0 left-10 w-px bg-gradient-to-b from-taupe/60 to-taupe/15 sm:left-16 md:left-20"
          />
          {visible.map((p, i) => (
            <PostSlip
              key={p.id}
              post={p}
              index={i + 1}
              onChange={(next) => update(p.id, next)}
              onTag={onTag}
              nextPath={nextPath}
            />
          ))}
          <div className="relative pb-4">
            <span
              aria-hidden
              className="absolute -left-10 w-10 pr-2 text-right font-mono text-[0.6875rem] text-taupe/60 sm:-left-16 sm:w-16 sm:pr-4 md:-left-20 md:w-20"
            >
              ∎
            </span>
            <p className="label text-taupe">end of the wall · {visible.length} slips</p>
          </div>
        </div>
      )}

      {searching && !query.trim() && scope === "wall" && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="label mt-6 text-taupe">
          type to search {posts.length} stories
        </motion.p>
      )}
    </div>
  );
}

function EmptyWall({
  searching,
  scope,
  action,
  onClear,
}: {
  searching: boolean;
  scope: Scope;
  action?: React.ReactNode;
  onClear: () => void;
}) {
  const copy = searching
    ? { title: "Nothing matches that", body: "No slip on the wall carries those words. Try a shorter term, a tag, or a handle." }
    : scope === "mine"
      ? { title: "You have not posted yet", body: "The wall only works because somebody goes first. It can be two messy sentences." }
      : scope.startsWith("circle:")
        ? { title: "This circle is quiet", body: "Nobody has written here yet. The first slip is always the hardest to pin up." }
        : { title: "The wall is bare", body: "Every story here is written by someone who was once the first one here." };

  return (
    <div className="relative pl-10 sm:pl-16 md:pl-20">
      <div aria-hidden className="absolute inset-y-0 left-10 w-px bg-gradient-to-b from-taupe/60 to-taupe/15 sm:left-16 md:left-20" />
      <div className="slip grain max-w-xl border border-ink/15 p-6 sm:p-8">
        <img
          src="/images/card.jpg"
          alt=""
          className="mb-5 h-40 w-full object-cover opacity-90 grayscale-[0.25]"
        />
        <h2 className="font-display text-2xl uppercase tracking-wide text-ink">{copy.title}</h2>
        <p className="mt-2 font-body text-[1.0625rem] leading-relaxed text-ink/75">{copy.body}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {action}
          {searching && (
            <button onClick={onClear} className="label border border-ink/30 px-3 py-2 text-ink/70 hover:border-stamp hover:text-stamp">
              clear search
            </button>
          )}
          {!searching && scope !== "mine" && (
            <Link href="/compose" className="label bg-ink px-3 py-2 text-paper transition-colors hover:bg-stamp">
              pin up the first slip
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
