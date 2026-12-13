"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertTriangle, Send } from "lucide-react";
import { ALL_TAGS } from "@/lib/format";
import { Scribe } from "./Scribe";
import { MediaPicker, type PendingMedia } from "./MediaPicker";
import { api } from "@/lib/session";
import { toast } from "./toast";

type CircleOption = { id: string; name: string; slug: string };

export function ComposeForm({ circles, handle }: { circles: CircleOption[]; handle: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [warning, setWarning] = useState(false);
  const [warningLabel, setWarningLabel] = useState("");
  const [circleId, setCircleId] = useState("");
  const [media, setMedia] = useState<PendingMedia[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const chars = body.trim().length;
  const ready = chars >= 20 && !sending;

  function toggleTag(t: string) {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : prev.length >= 5 ? prev : [...prev, t]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setError("You are offline. The story is still here — reconnect and send it.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await api("/api/posts", {
        method: "POST",
        body: JSON.stringify({
          title,
          body,
          tags,
          warning,
          warningLabel,
          circleId: circleId || null,
          mediaIds: media.map((m) => m.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      toast("Pinned to the wall.");
      router.push("/stories");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
      setSending(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-start">
    <form onSubmit={submit} className="relative pl-10 sm:pl-16 md:pl-20">
      <div aria-hidden className="absolute inset-y-0 left-10 w-px bg-gradient-to-b from-taupe/60 to-taupe/15 sm:left-16 md:left-20" />
      <span
        aria-hidden
        className="absolute -left-10 top-1 w-10 pr-2 text-right font-mono text-[0.6875rem] text-taupe/80 sm:-left-16 sm:w-16 sm:pr-4 md:-left-20 md:w-20"
      >
        NEW
      </span>

      <div className="slip grain border border-ink/15 px-4 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-ink/20 pb-3">
          <span className="font-mono text-[0.8125rem] font-medium text-ink">@{handle}</span>
          <span className="label text-ink/45">unsigned · no one will know</span>
        </div>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={140}
          placeholder="Give it a line, if it has one"
          className="mt-5 w-full border-0 border-b border-ink/25 bg-transparent pb-2 font-display text-[1.9rem] uppercase leading-tight tracking-wide text-ink outline-none placeholder:text-ink/30 focus:border-stamp sm:text-[2.5rem]"
        />

        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={12}
          placeholder="Start in the middle. Nobody is grading this."
          className="mt-5 w-full resize-y border border-ink/25 bg-paper-2/50 px-4 py-3 font-body text-[1.125rem] leading-[1.72] text-ink outline-none placeholder:text-ink/35 focus:border-stamp"
        />

        <div className="mt-2 flex items-center justify-between">
          <span className="label text-ink/40">at least 20 characters</span>
          <span
            className={`font-mono text-xs tabular-nums ${
              chars >= 20 ? "text-pine" : chars > 0 ? "text-stamp" : "text-ink/40"
            }`}
          >
            {chars}
          </span>
        </div>

        <MediaPicker value={media} onChange={setMedia} />

        {/* tags */}
        <div className="mt-7 border-t border-ink/20 pt-5">
          <p className="label mb-3 text-ink/50">what is this about · max 5</p>
          <div className="flex flex-wrap gap-1.5">
            {ALL_TAGS.map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => toggleTag(t)}
                className={`label border px-2 py-1 transition-colors ${
                  tags.includes(t)
                    ? "border-stamp bg-stamp text-paper"
                    : "border-ink/25 text-ink/60 hover:border-ink/60 hover:text-ink"
                }`}
              >
                #{t}
              </button>
            ))}
          </div>
        </div>

        {/* content note */}
        <div className="mt-6 border-t border-ink/20 pt-5">
          <label className="flex cursor-pointer items-center gap-3">
            <span
              className={`flex h-5 w-5 items-center justify-center border ${
                warning ? "border-stamp bg-stamp text-paper" : "border-ink/40 text-transparent"
              }`}
            >
              <AlertTriangle size={12} strokeWidth={2.4} />
            </span>
            <input
              type="checkbox"
              checked={warning}
              onChange={(e) => setWarning(e.target.checked)}
              className="sr-only"
            />
            <span className="label text-ink/70">add a content note</span>
          </label>
          {warning && (
            <motion.input
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              value={warningLabel}
              onChange={(e) => setWarningLabel(e.target.value)}
              placeholder="e.g. relapse detail, crisis thoughts"
              maxLength={60}
              className="mt-3 w-full border border-ink/30 bg-paper-2/60 px-3 py-2 font-mono text-sm text-ink outline-none placeholder:text-ink/40 focus:border-stamp"
            />
          )}
        </div>

        {/* circle */}
        <div className="mt-6 border-t border-ink/20 pt-5">
          <p className="label mb-3 text-ink/50">pin it in a circle · optional</p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCircleId("")}
              className={`label border px-2.5 py-1.5 ${
                circleId === "" ? "border-ink bg-ink text-paper" : "border-ink/25 text-ink/60 hover:border-ink/60"
              }`}
            >
              the open wall
            </button>
            {circles.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => setCircleId(c.id)}
                className={`label border px-2.5 py-1.5 ${
                  circleId === c.id ? "border-ink bg-ink text-paper" : "border-ink/25 text-ink/60 hover:border-ink/60"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          {circles.length === 0 && (
            <p className="mt-2 font-body text-[0.9375rem] italic text-ink/50">
              You have not joined a circle yet — join one and it will show up here.
            </p>
          )}
        </div>

        {error && (
          <p className="mt-6 border border-stamp bg-stamp/10 px-3 py-2 font-mono text-xs text-stamp">
            {error}
          </p>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-4 border-t border-ink/20 pt-5">
          <button
            type="submit"
            disabled={!ready}
            className="label flex items-center gap-2 bg-stamp px-5 py-3 text-paper transition-colors hover:bg-stamp-dim disabled:cursor-not-allowed disabled:bg-ink/30"
          >
            <Send size={14} /> {sending ? "pinning…" : "pin it to the wall"}
          </button>
          <Link href="/wall" className="label text-ink/50 underline decoration-ink/30 underline-offset-4 hover:text-ink">
            cancel
          </Link>
          <p className="label ml-auto text-ink/40">posting as @{handle}</p>
        </div>
      </div>
    </form>

    <Scribe
      body={body}
      onTag={toggleTag}
      onNote={(label) => {
        setWarning(true);
        setWarningLabel(label);
      }}
    />
    </div>
  );
}
