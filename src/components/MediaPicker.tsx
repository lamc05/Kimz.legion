"use client";

import { useRef, useState } from "react";
import { Image as ImageIcon, Mic, Video, X, Upload, AlertTriangle, Camera } from "lucide-react";
import { api } from "@/lib/session";
import { CameraCapture } from "./CameraCapture";
import { toast } from "./toast";

export type PendingMedia = {
  id: string;
  kind: "image" | "audio" | "video";
  url: string;
  name: string;
  bytes: number;
};

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,video/mp4,video/webm,video/quicktime";

const KIND_ICON = { image: ImageIcon, audio: Mic, video: Video } as const;

function sizeOf(n: number) {
  return n < 1024 * 1024
    ? `${(n / 1024).toFixed(0)} KB`
    : `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * File picker for a story: uploads each file straight away, shows what is
 * pending, and lets the visitor discard one before publishing.
 *
 * Uploads happen before the story exists, so they are recorded as pending
 * (`post_id = null`) and the publish call claims them. Abandoning the form
 * leaves nothing behind that the cleanup endpoint cannot remove.
 */
export function MediaPicker({
  value,
  onChange,
}: {
  value: PendingMedia[];
  onChange: (next: PendingMedia[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [camera, setCamera] = useState(false);

  // One upload path for files from disk, from drag-and-drop and from the
  // camera, so validation and the size ceiling apply identically to all three.
  async function handleFiles(list: FileList | File[] | null) {
    if (!list || !list.length || busy) return;
    setError("");
    setBusy(true);

    const accepted: PendingMedia[] = [];
    let failure = "";

    for (const file of Array.from(list)) {
      if (value.length + accepted.length >= 4) {
        failure = "A story can carry up to four files.";
        break;
      }
      const form = new FormData();
      form.append("file", file);

      try {
        const res = await api("/api/media", { method: "POST", body: form });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(String(data.error ?? "Upload failed."));
        accepted.push(data.media as PendingMedia);
      } catch (err) {
        failure = err instanceof Error ? err.message : "Upload failed.";
        break;
      }
    }

    if (accepted.length) onChange([...value, ...accepted]);
    if (failure) setError(failure);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function discard(item: PendingMedia) {
    onChange(value.filter((m) => m.id !== item.id));
    try {
      await api(`/api/media?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
    } catch {
      /* already removed from this story either way */
    }
    toast("File removed.");
  }

  return (
    <div className="mt-6 border-t border-ink/20 pt-5">
      <p className="label mb-3 text-ink/50">
        photos, voice notes or clips · max 4 files · 4 MB each
      </p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center gap-2 border border-dashed px-4 py-6 text-center transition-colors ${
          dragging ? "border-stamp bg-stamp/10" : "border-ink/30 bg-paper-2/50"
        }`}
      >
        <Upload size={18} className="text-ink/45" />
        <p className="font-body text-[0.9375rem] text-ink/60">
          drop files here, or
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="label border border-ink/40 px-3 py-2 text-ink/70 transition-colors hover:border-stamp hover:text-stamp disabled:opacity-50"
          >
            {busy ? "uploading…" : "choose files"}
          </button>
          <button
            type="button"
            onClick={() => setCamera(true)}
            disabled={busy}
            className="label flex items-center gap-1.5 border border-ink/40 px-3 py-2 text-ink/70 transition-colors hover:border-stamp hover:text-stamp disabled:opacity-50"
          >
            <Camera size={13} /> camera
          </button>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>

      {error && (
        <p className="mt-3 flex items-start gap-2 border border-stamp bg-stamp/10 px-3 py-2 font-mono text-[0.75rem] leading-relaxed text-ink">
          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-stamp" />
          {error}
        </p>
      )}

      {value.length > 0 && (
        <ul className="mt-3 space-y-2">
          {value.map((m) => {
            const Icon = KIND_ICON[m.kind];
            return (
              <li
                key={m.id}
                className="flex items-center gap-3 border border-ink/25 bg-paper-2/60 px-3 py-2"
              >
                {m.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.url}
                    alt=""
                    className="h-10 w-10 shrink-0 object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-ink/10">
                    <Icon size={16} className="text-ink/60" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[0.75rem] text-ink">
                    {m.name}
                  </span>
                  <span className="label text-ink/45">
                    {m.kind} · {sizeOf(m.bytes)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void discard(m)}
                  className="label flex shrink-0 items-center gap-1 text-ink/45 transition-colors hover:text-stamp"
                  aria-label={`Remove ${m.name}`}
                >
                  <X size={14} /> remove
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {camera && (
        <CameraCapture
          onClose={() => setCamera(false)}
          onFile={(file) => {
            setCamera(false);
            void handleFiles([file]);
          }}
          onUnsupported={(reason) => {
            setCamera(false);
            setError(reason);
          }}
        />
      )}
    </div>
  );
}
