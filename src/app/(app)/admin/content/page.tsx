"use client";

import { useState } from "react";
import Link from "next/link";
import { Panel, Badge, Empty, Loading, ConfirmButton, action, useJson, Pager } from "@/components/AdminKit";

type Item = {
  id: string;
  title?: string;
  body: string;
  tags?: string[];
  warning?: boolean;
  held?: number;
  createdAt: string;
  author: string;
  mediaCount?: number;
  replyCount?: number;
  postId?: string;
  reportCount: number;
};

type Payload = { kind: string; items: Item[]; total: number; flagged?: number };

const PAGE = 50;

export default function ContentPage() {
  const [kind, setKind] = useState<"posts" | "replies">("posts");
  const [q, setQ] = useState("");
  const [flagged, setFlagged] = useState(false);
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({
    kind,
    limit: String(PAGE),
    offset: String((page - 1) * PAGE),
  });
  if (q) params.set("q", q);
  if (flagged) params.set("flagged", "1");

  const { data, error, loading, refresh } = useJson<Payload>(
    `/api/admin/content?${params.toString()}`,
    [kind, q, flagged, page],
  );

  if (error) return <p className="border border-stamp bg-stamp/10 p-4 font-body text-paper">{error}</p>;

  async function remove(id: string) {
    const ok = await action(
      `/api/admin/content?kind=${kind}&id=${id}`,
      {},
      "DELETE",
      kind === "posts" ? "Story removed." : "Reply removed.",
    );
    if (ok) refresh();
  }

  async function bulkRemove() {
    const ids = (data?.items ?? []).map((i) => i.id);
    if (!ids.length) return;
    const res = await fetch("/api/admin/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, kind }),
    });
    const j = await res.json().catch(() => ({}));
    const { toast } = await import("@/components/toast");
    toast(res.ok ? `${j.removed} removed.` : String(j.error ?? "Failed."), res.ok ? "ink" : "alert");
    if (res.ok) refresh();
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-taupe/35 pb-4">
        <div>
          <p className="label text-stamp">every story and reply on the wall</p>
          <h1 className="mt-2 font-display text-[3rem] uppercase leading-none text-paper">Content</h1>
        </div>
        <div className="flex items-center gap-2">
          {data?.flagged !== undefined && (
            <span className="label text-stamp">{data.flagged} content-noted</span>
          )}
          <span className="label text-taupe">{data?.total.toLocaleString() ?? "—"} total</span>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {(["posts", "replies"] as const).map((k) => (
          <button
            key={k}
            onClick={() => {
              setKind(k);
              setPage(1);
            }}
            className={`label border px-3 py-2 transition-colors ${
              kind === k
                ? "border-paper bg-paper text-ink"
                : "border-taupe/50 text-taupe-2 hover:border-paper/70"
            }`}
          >
            {k}
          </button>
        ))}
        <button
          onClick={() => {
            setFlagged((f) => !f);
            setPage(1);
          }}
          className={`label border px-3 py-2 transition-colors ${
            flagged ? "border-stamp bg-stamp text-paper" : "border-taupe/50 text-taupe-2 hover:border-stamp hover:text-stamp"
          }`}
        >
          content-noted only
        </button>
        <div className="ml-auto flex items-center gap-2">
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="search title, body or handle"
            className="w-52 border border-taupe/50 bg-corridor px-3 py-2 font-mono text-xs text-paper outline-none placeholder:text-taupe focus:border-paper/70"
          />
          <ConfirmButton label="clear selection" confirmLabel="confirm" onConfirm={bulkRemove} />
        </div>
      </div>

      {loading && !data ? (
        <Loading rows={8} />
      ) : !data?.items.length ? (
        <Empty>Nothing here. {q ? "Try a different search." : "The wall is empty."}</Empty>
      ) : (
        <>
          <div className="space-y-3">
            {data.items.map((item) => (
              <Panel
                key={item.id}
                title={kind === "posts" ? item.title || "(untitled)" : "reply"}
                meta={`${item.author} · ${new Date(item.createdAt).toLocaleString()}`}
                action={
                  <div className="flex items-center gap-2">
                    {item.warning && <Badge tone="open">noted</Badge>}
                    {kind === "posts" && item.reportCount > 0 && (
                      <Badge tone="open">{item.reportCount} reports</Badge>
                    )}
                    {kind === "posts" && (item.mediaCount ?? 0) > 0 && (
                      <Badge tone="member">{item.mediaCount} files</Badge>
                    )}
                    {kind === "posts" && <Badge tone="member">{item.held} held</Badge>}
                  </div>
                }
              >
                <p className="whitespace-pre-line font-body text-[1rem] leading-relaxed text-paper">
                  {item.body.slice(0, 700)}
                  {item.body.length > 700 ? "…" : ""}
                </p>
                {kind === "posts" && item.tags && item.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.tags.map((t) => (
                      <span key={t} className="label border border-taupe/45 px-1.5 py-0.5 text-taupe">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-taupe/30 pt-3">
                  {kind === "posts" && (
                    <Link
                      href={`/wall#post-${item.id}`}
                      className="label text-stamp hover:underline"
                    >
                      view on the wall →
                    </Link>
                  )}
                  <span className="label text-taupe">
                    {kind === "posts" ? `${item.replyCount ?? 0} replies` : `in ${(item.postId ?? "").slice(0, 8)}…`}
                  </span>
                  <span className="ml-auto">
                    <ConfirmButton
                      label="delete"
                      confirmLabel="confirm delete"
                      onConfirm={() => remove(item.id)}
                    />
                  </span>
                </div>
              </Panel>
            ))}
          </div>
          <Pager page={page} total={data.total} pageSize={PAGE} onChange={setPage} />
        </>
      )}
    </div>
  );
}
