"use client";

import { useState } from "react";
import { Panel, Badge, Empty, Loading, ConfirmButton, action, useJson, Pager } from "@/components/AdminKit";

type Report = {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  note: string;
  status: string;
  createdAt: string;
  reporter: string;
  targetHandle: string;
  targetTitle: string | null;
  targetBody: string | null;
  replyBody: string | null;
  targetPreview: string;
};

type Payload = { reports: Report[]; open: number; status: string };

const REASONS = ["harassment", "threat", "spam", "illegal", "sexual content", "self-harm", "other"];
const PAGE = 50;

export default function ModerationPage() {
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(1);
  const { data, error, loading, refresh } = useJson<Payload>(
    `/api/admin/reports?status=${status}&limit=${PAGE}&offset=${(page - 1) * PAGE}`,
    [status, page],
  );

  if (error) return <p className="border border-stamp bg-stamp/10 p-4 font-body text-paper">{error}</p>;

  const tabs = [
    { key: "open", label: "Open" },
    { key: "actioned", label: "Actioned" },
    { key: "dismissed", label: "Dismissed" },
  ];

  async function resolve(id: string, next: "actioned" | "dismissed") {
    const ok = await action("/api/admin/reports", { id, action: next }, "PATCH",
      next === "actioned" ? "Actioned — account suspended." : "Dismissed.");
    if (ok) refresh();
  }

  async function bulk(next: "actioned" | "dismissed") {
    const ids = (data?.reports ?? []).map((r) => r.id);
    if (!ids.length) return;
    const res = await fetch(`/api/admin/reports?ids=${ids.join(",")}&action=${next}`, {
      method: "DELETE",
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      const { toast } = await import("@/components/toast");
      toast(String(j.error ?? "Bulk update failed."), "alert");
      return;
    }
    const { toast } = await import("@/components/toast");
    toast(`${j.updated} report(s) ${next}.`);
    refresh();
  }

  const openCount = data?.open ?? 0;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-taupe/35 pb-4">
        <div>
          <p className="label text-stamp">content and members reported by members</p>
          <h1 className="mt-2 font-display text-[3rem] uppercase leading-none text-paper">
            Moderation
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="label text-stamp">{openCount} open</span>
          <button
            onClick={refresh}
            className="label border border-taupe/50 px-3 py-2 text-taupe-2 hover:border-paper/70 hover:text-paper"
          >
            refresh
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => {
              setStatus(t.key);
              setPage(1);
            }}
            className={`label border px-3 py-2 transition-colors ${
              status === t.key
                ? "border-paper bg-paper text-ink"
                : "border-taupe/50 text-taupe-2 hover:border-paper/70"
            }`}
          >
            {t.label}
          </button>
        ))}
        {status === "open" && data && data.reports.length > 0 && (
          <div className="ml-auto flex gap-2">
            <button
              onClick={() => bulk("dismissed")}
              className="label border border-taupe/50 px-3 py-2 text-taupe-2 hover:border-paper/70"
            >
              dismiss all {data.reports.length}
            </button>
            <button
              onClick={() => bulk("actioned")}
              className="label border border-stamp px-3 py-2 text-stamp hover:bg-stamp hover:text-paper"
            >
              action all {data.reports.length}
            </button>
          </div>
        )}
      </div>

      {loading && !data ? (
        <Loading rows={6} />
      ) : !data?.reports.length ? (
        <Empty>
          {status === "open"
            ? "Nothing to review. The queue is clear."
            : `No ${status} reports yet.`}
        </Empty>
      ) : (
        <>
          <div className="space-y-3">
            {data.reports.map((r) => (
              <Panel
                key={r.id}
                title={r.reason}
                meta={`${r.targetType} · ${new Date(r.createdAt).toLocaleString()}`}
                action={<Badge tone={r.status}>{r.status}</Badge>}
              >
                <div className="space-y-3">
                  <p className="font-body text-[0.9375rem] leading-relaxed text-taupe-2">
                    Reported by <span className="text-paper">@{r.reporter}</span>
                    {r.note ? <> — “{r.note}”</> : " with no note."}
                  </p>

                  <div className="border border-taupe/40 bg-corridor px-3 py-3">
                    <p className="label mb-1.5 text-taupe">
                      {r.targetType === "member"
                        ? `member @${r.targetHandle}`
                        : r.targetType === "post"
                          ? `story: ${r.targetTitle ?? "untitled"}`
                          : "reply"}
                    </p>
                    <p className="whitespace-pre-line font-body text-[1rem] leading-relaxed text-paper">
                      {(r.targetPreview || r.targetBody || "").slice(0, 700) || "(no content)"}
                    </p>
                    <p className="label mt-2 text-taupe">by @{r.targetHandle}</p>
                  </div>

                  {r.status === "open" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => resolve(r.id, "actioned")}
                        className="label bg-stamp px-3 py-2 text-paper hover:bg-stamp-dim"
                      >
                        action · suspend account
                      </button>
                      <ConfirmButton
                        label="dismiss"
                        confirmLabel="confirm dismiss"
                        tone="quiet"
                        onConfirm={() => resolve(r.id, "dismissed")}
                      />
                    </div>
                  )}
                  {r.status !== "open" && (
                    <p className="label text-taupe">
                      {r.status === "actioned"
                        ? "Action taken — the reported account is suspended and the entry is in the audit log."
                        : "Dismissed — no action taken."}
                    </p>
                  )}
                </div>
              </Panel>
            ))}
          </div>
          <Pager page={page} total={data.open + (page - 1) * PAGE} pageSize={PAGE} onChange={setPage} />
        </>
      )}

      <p className="label text-taupe">
        Reasons seen: {REASONS.join(" · ")}
      </p>
    </div>
  );
}
