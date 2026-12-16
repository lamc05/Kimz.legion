"use client";

import { useState } from "react";
import { Empty, Loading, useJson, Pager } from "@/components/AdminKit";

type Entry = {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  detail: string;
  createdAt: string;
  actor: string;
};

type Payload = { entries: Entry[]; total: number; actions: string[] };

const PAGE = 100;

export default function AuditPage() {
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({ limit: String(PAGE), offset: String((page - 1) * PAGE) });
  if (action) params.set("action", action);

  const { data, error, loading, refresh } = useJson<Payload>(
    `/api/admin/audit?${params.toString()}`,
    [action, page],
  );

  if (error) return <p className="border border-stamp bg-stamp/10 p-4 font-body text-paper">{error}</p>;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-taupe/35 pb-4">
        <div>
          <p className="label text-stamp">append-only · nothing here can be deleted</p>
          <h1 className="mt-2 font-display text-[3rem] uppercase leading-none text-paper">
            Audit log
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="label text-taupe">{data?.total.toLocaleString() ?? "—"} entries</span>
          <button
            onClick={refresh}
            className="label border border-taupe/50 px-3 py-2 text-taupe-2 hover:border-paper/70 hover:text-paper"
          >
            refresh
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => {
            setAction("");
            setPage(1);
          }}
          className={`label border px-3 py-2 transition-colors ${
            !action ? "border-paper bg-paper text-ink" : "border-taupe/50 text-taupe-2 hover:border-paper/70"
          }`}
        >
          all
        </button>
        {(data?.actions ?? []).map((a) => (
          <button
            key={a}
            onClick={() => {
              setAction(a);
              setPage(1);
            }}
            className={`label border px-3 py-2 transition-colors ${
              action === a
                ? "border-paper bg-paper text-ink"
                : "border-taupe/50 text-taupe-2 hover:border-paper/70"
            }`}
          >
            {a}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <Loading rows={8} />
      ) : !data?.entries.length ? (
        <Empty>No administrative actions recorded yet.</Empty>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-taupe/40">
                  <th className="label py-2 pr-3 text-taupe">when</th>
                  <th className="label py-2 pr-3 text-taupe">who</th>
                  <th className="label py-2 pr-3 text-taupe">action</th>
                  <th className="label py-2 pr-3 text-taupe">what</th>
                </tr>
              </thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr key={e.id} className="border-b border-taupe/25 align-top">
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-[0.6875rem] text-taupe">
                      {new Date(e.createdAt).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-[0.75rem] text-paper">
                      @{e.actor}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3">
                      <span className="label border border-taupe/50 px-1.5 py-0.5 text-taupe-2">
                        {e.action}
                      </span>
                    </td>
                    <td className="py-2.5 font-body text-[0.9375rem] leading-snug text-taupe-2">
                      {e.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} total={data.total} pageSize={PAGE} onChange={setPage} />
        </>
      )}
    </div>
  );
}
