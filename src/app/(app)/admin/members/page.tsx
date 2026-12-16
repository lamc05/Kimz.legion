"use client";

import { useState } from "react";
import Link from "next/link";
import { Panel, Badge, Empty, Loading, ConfirmButton, action, useJson, Pager } from "@/components/AdminKit";

type Member = {
  id: string;
  handle: string;
  email: string;
  role: string;
  status: string;
  suspendedUntil: string | null;
  adminNote: string;
  note: string;
  carries: string[];
  joinedAt: string;
  google: boolean;
  firebase: boolean;
  storyCount: number;
  replyCount: number;
  heldCount: number;
  reportCount: number;
};

type Payload = { members: Member[]; total: number };

const PAGE = 50;

export default function MembersPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");
  const [sort, setSort] = useState("joined");
  const [page, setPage] = useState(1);
  const [noteFor, setNoteFor] = useState<{ id: string; value: string } | null>(null);

  const params = new URLSearchParams({ limit: String(PAGE), offset: String((page - 1) * PAGE), sort });
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (role) params.set("role", role);

  const { data, error, loading, refresh } = useJson<Payload>(
    `/api/admin/members?${params.toString()}`,
    [q, status, role, sort, page],
  );

  if (error) return <p className="border border-stamp bg-stamp/10 p-4 font-body text-paper">{error}</p>;

  async function patch(id: string, body: Record<string, unknown>, ok: string) {
    const okResult = await action("/api/admin/members", { id, ...body }, "PATCH", ok);
    if (okResult) refresh();
  }

  async function remove(m: Member) {
    const res = await fetch(`/api/admin/members?id=${m.id}&confirm=${encodeURIComponent(m.handle)}`, {
      method: "DELETE",
    });
    const j = await res.json().catch(() => ({}));
    const { toast } = await import("@/components/toast");
    if (!res.ok) {
      toast(String(j.error ?? "Could not delete that member."), "alert");
      return;
    }
    toast(`Removed @${m.handle}: ${j.removed.stories} stories, ${j.removed.replies} replies.`);
    refresh();
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-taupe/35 pb-4">
        <div>
          <p className="label text-stamp">every account on the wall</p>
          <h1 className="mt-2 font-display text-[3rem] uppercase leading-none text-paper">Members</h1>
        </div>
        <span className="label text-taupe">{data?.total.toLocaleString() ?? "—"} total</span>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="search handle, email or bio"
          className="w-56 border border-taupe/50 bg-corridor px-3 py-2 font-mono text-xs text-paper outline-none placeholder:text-taupe focus:border-paper/70"
        />
        {[
          { value: status, set: setStatus, label: "status", options: ["", "active", "suspended", "banned"] },
          { value: role, set: setRole, label: "role", options: ["", "member", "moderator", "admin"] },
          { value: sort, set: setSort, label: "sort", options: ["joined", "handle", "stories"] },
        ].map((f) => (
          <select
            key={f.label}
            value={f.value}
            onChange={(e) => {
              f.set(e.target.value);
              setPage(1);
            }}
            className="label border border-taupe/50 bg-corridor px-3 py-2 text-taupe-2 outline-none focus:border-paper/70"
          >
            {f.options.map((o) => (
              <option key={o} value={o}>
                {o || f.label}
              </option>
            ))}
          </select>
        ))}
      </div>

      {loading && !data ? (
        <Loading rows={8} />
      ) : !data?.members.length ? (
        <Empty>No members match that filter.</Empty>
      ) : (
        <>
          <div className="space-y-3">
            {data.members.map((m) => (
              <Panel
                key={m.id}
                title={`@${m.handle}`}
                meta={`${new Date(m.joinedAt).toLocaleDateString()} · ${m.email}`}
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={m.role}>{m.role}</Badge>
                    <Badge tone={m.status}>{m.status}</Badge>
                    {m.reportCount > 0 && <Badge tone="open">{m.reportCount} reports</Badge>}
                  </div>
                }
              >
                <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
                  <div className="space-y-3">
                    {m.note && (
                      <p className="font-body text-[1rem] leading-relaxed text-taupe-2">“{m.note}”</p>
                    )}
                    {m.carries.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {m.carries.map((c) => (
                          <span key={c} className="label border border-taupe/45 px-1.5 py-0.5 text-taupe">
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-4 border-t border-taupe/30 pt-3">
                      <span className="label text-taupe">{m.storyCount} stories</span>
                      <span className="label text-taupe">{m.replyCount} replies</span>
                      <span className="label text-taupe">{m.heldCount} held</span>
                      <span className="label text-taupe">
                        {m.google || m.firebase ? "oauth linked" : "password"}
                      </span>
                    </div>
                    <p className="label text-taupe">
                      joined {new Date(m.joinedAt).toLocaleString()}
                      {m.suspendedUntil && ` · suspended until ${new Date(m.suspendedUntil).toLocaleString()}`}
                    </p>
                  </div>

                  <div className="space-y-2 border-l border-taupe/30 pl-4">
                    <p className="label text-taupe">actions</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => patch(m.id, { role: m.role === "admin" ? "moderator" : "admin" }, `Role changed to ${m.role === "admin" ? "moderator" : "admin"}.`)}
                        className="label border border-taupe/50 px-2.5 py-1.5 text-taupe-2 hover:border-paper/70"
                      >
                        {m.role === "admin" ? "demote to mod" : "make admin"}
                      </button>
                      <button
                        onClick={() => patch(m.id, { role: m.role === "member" ? "moderator" : "member" }, "Role updated.")}
                        className="label border border-taupe/50 px-2.5 py-1.5 text-taupe-2 hover:border-paper/70"
                      >
                        {m.role === "member" ? "make mod" : "revert to member"}
                      </button>
                      {m.status !== "suspended" ? (
                        <button
                          onClick={() => patch(m.id, { status: "suspended" }, `@${m.handle} suspended.`)}
                          className="label border border-taupe/50 px-2.5 py-1.5 text-taupe-2 hover:border-stamp hover:text-stamp"
                        >
                          suspend
                        </button>
                      ) : (
                        <button
                          onClick={() => patch(m.id, { status: "active" }, `@${m.handle} reinstated.`)}
                          className="label border border-pine px-2.5 py-1.5 text-pine hover:bg-pine/20"
                        >
                          reinstate
                        </button>
                      )}
                      <Link
                        href={`/roll/${m.handle}`}
                        className="label border border-taupe/50 px-2.5 py-1.5 text-taupe-2 hover:border-paper/70"
                      >
                        profile
                      </Link>
                      <ConfirmButton
                        label="delete"
                        confirmLabel={`confirm @${m.handle}`}
                        onConfirm={() => remove(m)}
                      />
                    </div>

                    <label className="block">
                      <span className="label mb-1 block text-taupe">
                        moderator note · private
                      </span>
                      <div className="flex gap-2">
                        <input
                          value={noteFor?.id === m.id ? noteFor.value : m.adminNote}
                          onChange={(e) => setNoteFor({ id: m.id, value: e.target.value })}
                          placeholder="not shown to the member"
                          className="min-w-0 flex-1 border border-taupe/55 bg-corridor px-2 py-1.5 font-mono text-xs text-paper outline-none placeholder:text-taupe focus:border-paper/70"
                        />
                        <button
                          onClick={() =>
                            noteFor?.id === m.id &&
                            patch(m.id, { adminNote: noteFor.value }, "Note saved.")
                          }
                          disabled={noteFor?.id !== m.id}
                          className="label border border-taupe/50 px-2.5 py-1.5 text-taupe-2 disabled:opacity-40 hover:border-paper/70"
                        >
                          save
                        </button>
                      </div>
                      <span className="label mt-1 block text-taupe/70">
                        never visible to the member
                      </span>
                    </label>
                  </div>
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
