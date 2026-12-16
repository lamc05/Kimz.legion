"use client";

import { useState } from "react";
import Link from "next/link";
import { Panel, Badge, Empty, Loading, ConfirmButton, action, useJson } from "@/components/AdminKit";

type Circle = {
  id: string;
  slug: string;
  name: string;
  blurb: string;
  rule: string;
  state: string;
  memberCount: number;
  postCount: number;
  lastActivity: string | null;
};

type Payload = { circles: Circle[]; total: number };

const BLANK = { name: "", blurb: "", rule: "" };

export default function CirclesAdminPage() {
  const { data, error, loading, refresh } = useJson<Payload>("/api/admin/circles");
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState(BLANK);
  const [members, setMembers] = useState<{ handle: string; joinedAt: string }[] | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  if (error) return <p className="border border-stamp bg-stamp/10 p-4 font-body text-paper">{error}</p>;

  async function create() {
    const ok = await action("/api/admin/circles", draft, "POST", `Created “${draft.name}”.`);
    if (ok) {
      setDraft(BLANK);
      setCreating(false);
      refresh();
    }
  }

  async function archive(c: Circle) {
    const ok = await action(
      `/api/admin/circles?id=${c.id}`,
      {},
      "DELETE",
      `“${c.name}” archived — its ${c.postCount} stories are preserved.`,
    );
    if (ok) refresh();
  }

  async function showMembers(c: Circle) {
    setViewing(c.id);
    try {
      const res = await fetch(`/api/admin/circles`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: c.id }),
      });
      const j = await res.json();
      setMembers(j.members ?? []);
    } catch {
      setMembers([]);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-taupe/35 pb-4">
        <div>
          <p className="label text-stamp">the rooms members gather in</p>
          <h1 className="mt-2 font-display text-[3rem] uppercase leading-none text-paper">Circles</h1>
        </div>
        <button
          onClick={() => setCreating((c) => !c)}
          className="label bg-stamp px-3 py-2.5 text-paper hover:bg-stamp-dim"
        >
          {creating ? "cancel" : "+ new circle"}
        </button>
      </header>

      {creating && (
        <Panel title="New circle" meta="one rule, always">
          <div className="space-y-3">
            <label className="block">
              <span className="label mb-1 block text-taupe">name</span>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Caregivers at 3am"
                className="w-full border border-taupe/55 bg-corridor px-3 py-2 font-body text-paper outline-none focus:border-paper/70"
              />
            </label>
            <label className="block">
              <span className="label mb-1 block text-taupe">who is it for</span>
              <textarea
                value={draft.blurb}
                onChange={(e) => setDraft({ ...draft, blurb: e.target.value })}
                rows={2}
                placeholder="One line explaining who belongs here."
                className="w-full resize-none border border-taupe/55 bg-corridor px-3 py-2 font-body text-paper outline-none focus:border-paper/70"
              />
            </label>
            <label className="block">
              <span className="label mb-1 block text-taupe">the one rule</span>
              <textarea
                value={draft.rule}
                onChange={(e) => setDraft({ ...draft, rule: e.target.value })}
                rows={2}
                placeholder="No advice unless asked. No comparing. You may say “me too” at any hour."
                className="w-full resize-none border border-taupe/55 bg-corridor px-3 py-2 font-body text-paper outline-none focus:border-paper/70"
              />
            </label>
            <button
              onClick={create}
              disabled={!draft.name.trim() || !draft.blurb.trim() || !draft.rule.trim()}
              className="label bg-stamp px-4 py-2.5 text-paper hover:bg-stamp-dim disabled:opacity-40"
            >
              create circle
            </button>
          </div>
        </Panel>
      )}

      {loading && !data ? (
        <Loading rows={4} />
      ) : !data?.circles.length ? (
        <Empty>No circles yet. Create the first one.</Empty>
      ) : (
        <div className="space-y-3">
          {data.circles.map((c) => (
            <Panel
              key={c.id}
              title={c.name}
              meta={`${c.memberCount} members · ${c.postCount} slips${
                c.lastActivity ? ` · last ${new Date(c.lastActivity).toLocaleDateString()}` : ""
              }`}
              action={
                <div className="flex items-center gap-2">
                  <Badge tone={c.state}>{c.state}</Badge>
                  <Link href={`/circles/${c.slug}`} className="label text-stamp hover:underline">
                    view →
                  </Link>
                </div>
              }
            >
              <p className="font-body text-[1rem] leading-relaxed text-taupe-2">{c.blurb}</p>
              <p className="mt-3 border-l-2 border-stamp/70 pl-3 font-body text-[0.9375rem] italic text-taupe">
                {c.rule}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-taupe/30 pt-3">
                <button
                  onClick={() => showMembers(c)}
                  className="label border border-taupe/50 px-2.5 py-1.5 text-taupe-2 hover:border-paper/70"
                >
                  {viewing === c.id ? "hide members" : `members (${c.memberCount})`}
                </button>
                <button
                  onClick={() =>
                    action(
                      "/api/admin/circles",
                      { id: c.id, state: c.state === "archived" ? "open" : "archived" },
                      "PUT",
                      c.state === "archived" ? "Circle reopened." : "Circle archived.",
                    ).then((ok) => ok && refresh())
                  }
                  className="label border border-taupe/50 px-2.5 py-1.5 text-taupe-2 hover:border-paper/70"
                >
                  {c.state === "archived" ? "reopen" : "archive"}
                </button>
                <span className="ml-auto">
                  <ConfirmButton
                    label="remove"
                    confirmLabel="confirm archive"
                    onConfirm={() => archive(c)}
                  />
                </span>
              </div>

              {viewing === c.id && (
                <div className="mt-3 border-t border-taupe/30 pt-3">
                  <p className="label mb-2 text-taupe">members</p>
                  {members === null ? (
                    <Loading rows={3} />
                  ) : members.length === 0 ? (
                    <p className="font-body text-taupe">Nobody has joined yet.</p>
                  ) : (
                    <ul className="grid gap-1 sm:grid-cols-2">
                      {members.map((m) => (
                        <li key={m.handle} className="flex items-baseline justify-between">
                          <Link
                            href={`/roll/${m.handle}`}
                            className="font-mono text-xs text-paper hover:text-stamp"
                          >
                            @{m.handle}
                          </Link>
                          <span className="label text-taupe">
                            {new Date(m.joinedAt).toLocaleDateString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
