"use client";

import { useState } from "react";
import Link from "next/link";
import { Panel, Badge, Empty, Loading, ConfirmButton, action, useJson, Pager } from "@/components/AdminKit";

type Item = {
  id: string;
  kind: string;
  url: string;
  mimeType: string;
  bytes: number;
  createdAt: string;
  poster: string;
  postTitle: string | null;
  postId: string | null;
  orphan: boolean;
};

type Payload = {
  items: Item[];
  usage: {
    bytes: number;
    files: number;
    orphans: number;
    images: number;
    audio: number;
    video: number;
    gigabytes: string;
  };
};

const PAGE = 50;
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`;

export default function MediaAdminPage() {
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ limit: String(PAGE), offset: String((page - 1) * PAGE) });
  if (kind) params.set("kind", kind);

  const { data, error, loading, refresh } = useJson<Payload>(
    `/api/admin/media?${params.toString()}`,
    [kind, page],
  );

  if (error) return <p className="border border-stamp bg-stamp/10 p-4 font-body text-paper">{error}</p>;

  const u = data?.usage;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-taupe/35 pb-4">
        <div>
          <p className="label text-stamp">storage is the one thing that grows with every byte</p>
          <h1 className="mt-2 font-display text-[3rem] uppercase leading-none text-paper">Media</h1>
        </div>
        <span className="label text-taupe">{u ? `${u.gigabytes} GB used` : "…"}</span>
      </header>

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: "files", value: u?.files ?? 0 },
          { label: "images", value: u?.images ?? 0 },
          { label: "audio", value: u?.audio ?? 0 },
          { label: "video", value: u?.video ?? 0 },
        ].map((s) => (
          <div key={s.label} className="border border-taupe/40 bg-corridor-2 p-3">
            <p className="label text-taupe">{s.label}</p>
            <p className="mt-1 font-display text-2xl tabular-nums text-paper">{s.value}</p>
          </div>
        ))}
      </div>

      {u && u.orphans > 0 && (
        <p className="border border-stamp/60 bg-stamp/10 px-4 py-3 font-body text-[0.9375rem] text-paper">
          {u.orphans} file{u.orphans === 1 ? "" : "s"} uploaded but never attached to a story —
          they cost storage and reach nothing.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { value: "", label: "all" },
          { value: "image", label: "images" },
          { value: "audio", label: "audio" },
          { value: "video", label: "video" },
        ].map((f) => (
          <button
            key={f.label}
            onClick={() => {
              setKind(f.value);
              setPage(1);
            }}
            className={`label border px-3 py-2 transition-colors ${
              kind === f.value
                ? "border-paper bg-paper text-ink"
                : "border-taupe/50 text-taupe-2 hover:border-paper/70"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <Loading rows={6} />
      ) : !data?.items.length ? (
        <Empty>No uploads yet.</Empty>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((m) => (
              <Panel
                key={m.id}
                title={m.kind}
                meta={`${mb(m.bytes)} · ${new Date(m.createdAt).toLocaleDateString()}`}
                action={m.orphan ? <Badge tone="open">orphan</Badge> : undefined}
              >
                <div className="space-y-3">
                  {m.kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.url}
                      alt=""
                      className="max-h-44 w-full bg-ink object-cover"
                      loading="lazy"
                    />
                  ) : m.kind === "audio" ? (
                    <audio controls preload="metadata" src={m.url} className="w-full" />
                  ) : (
                    <video controls preload="metadata" src={m.url} className="max-h-44 w-full bg-ink" />
                  )}

                  <p className="label text-taupe">
                    by @{m.poster}
                    {m.postId ? (
                      <>
                        {" · in "}
                        <Link href={`/wall#post-${m.postId}`} className="text-stamp hover:underline">
                          {m.postTitle || "a story"}
                        </Link>
                      </>
                    ) : (
                      " · not attached"
                    )}
                  </p>

                  <div className="flex items-center justify-between border-t border-taupe/30 pt-3">
                    <a
                      href={m.url}
                      target="_blank"
                      rel="noreferrer"
                      className="label text-taupe hover:text-paper"
                    >
                      open ↗
                    </a>
                    <ConfirmButton
                      label="delete"
                      confirmLabel="confirm delete"
                      onConfirm={async () => {
                        const ok = await action(
                          `/api/admin/media?id=${m.id}`,
                          {},
                          "DELETE",
                          "File deleted.",
                        );
                        if (ok) refresh();
                      }}
                    />
                  </div>
                </div>
              </Panel>
            ))}
          </div>
          <Pager page={page} total={u?.files ?? 0} pageSize={PAGE} onChange={setPage} />
        </>
      )}
    </div>
  );
}
