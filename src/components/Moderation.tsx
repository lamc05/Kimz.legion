"use client";

import { useState } from "react";
import { Flag, Ban, X, ShieldAlert } from "lucide-react";
import { api, useSession } from "@/lib/session";
import { toast } from "./toast";

const REASONS = [
  "harassment",
  "threat",
  "spam",
  "illegal",
  "sexual content",
  "self-harm",
  "other",
] as const;

/**
 * Report dialog.
 *
 * Required by Google Play's UGC policy for any app with user-generated
 * content: users must be able to report objectionable content, and the report
 * must reach the operator without exposing the reporter. One report per target
 * is allowed, so a determined member cannot flood the queue.
 */
export function ReportButton({
  targetType,
  targetId,
  compact = false,
}: {
  targetType: "post" | "reply" | "member";
  targetId: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("harassment");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await api("/api/reports", {
        method: "POST",
        body: JSON.stringify({ targetType, targetId, reason, note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String(data.error ?? "Could not send that."));
      setOpen(false);
      setNote("");
      toast(
        data.alreadyReported
          ? "You already reported that. A moderator has it."
          : "Reported. A moderator will look at it — nobody sees who reported.",
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not send that report.", "alert");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`label flex items-center gap-1.5 transition-colors ${
          compact
            ? "text-ink/40 opacity-0 transition group-hover:opacity-100 hover:text-stamp focus:opacity-100"
            : "text-taupe hover:text-stamp"
        }`}
        aria-label="Report this"
      >
        <Flag size={13} strokeWidth={1.8} />
        {compact ? "" : "report"}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/90 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md border border-taupe/50 bg-corridor-2 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="label text-stamp">report this {targetType}</p>
                <p className="mt-1.5 font-body text-[0.9375rem] leading-relaxed text-taupe-2">
                  Nobody will see that you reported. A moderator reviews it and decides what to
                  do.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-taupe hover:text-paper"
                aria-label="Cancel"
              >
                <X size={16} />
              </button>
            </div>

            <fieldset className="mt-4">
              <legend className="label mb-2 text-taupe">why</legend>
              <div className="flex flex-wrap gap-1.5">
                {REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className={`label border px-2.5 py-1.5 transition-colors ${
                      reason === r
                        ? "border-stamp bg-stamp text-paper"
                        : "border-taupe/55 text-taupe-2 hover:border-paper/70"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="mt-4 block">
              <span className="label mb-1.5 block text-taupe">anything else? optional</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                maxLength={500}
                className="w-full resize-none border border-taupe/55 bg-corridor px-3 py-2 font-body text-[1rem] text-paper outline-none focus:border-paper/70"
              />
            </label>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={submit}
                disabled={busy}
                className="label flex-1 bg-stamp px-4 py-2.5 text-paper transition-colors hover:bg-stamp-dim disabled:opacity-60"
              >
                {busy ? "sending…" : "send report"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="label border border-taupe/55 px-4 py-2.5 text-taupe-2 hover:border-paper/70"
              >
                cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Block / unblock a member.
 *
 * Required alongside reporting by Play's UGC policy. Blocking hides both
 * directions — the blocked member stops appearing to the blocker and vice
 * versa — and deletes nothing, so the wall's record stays intact.
 */
export function BlockButton({
  userId,
  handle,
  blocked: initial,
}: {
  userId: string;
  handle: string;
  blocked: boolean;
}) {
  const [blocked, setBlocked] = useState(initial);
  const [busy, setBusy] = useState(false);
  const { status } = useSession();

  async function toggle() {
    if (status !== "in") {
      toast("Sign in to block someone.");
      return;
    }
    if (busy) return;
    setBusy(true);
    const prev = blocked;
    setBlocked(!prev);
    try {
      const res = await api("/api/blocks", {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(String(data.error ?? "Could not update that."));
      setBlocked(data.blocked);
      toast(data.blocked ? `@${handle} is blocked.` : `@${handle} is unblocked.`);
    } catch (err) {
      setBlocked(prev);
      toast(err instanceof Error ? err.message : "Could not update that.", "alert");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={blocked}
      className={`label flex items-center gap-2 border px-3 py-2.5 transition-colors disabled:opacity-60 ${
        blocked
          ? "border-pine bg-pine/20 text-pine"
          : "border-taupe/55 text-taupe-2 hover:border-stamp hover:border-stamp"
      }`}
    >
      <Ban size={13} strokeWidth={1.8} />
      {blocked ? "blocked" : "block"}
    </button>
  );
}

/** Explains what blocking does — shown where members need to understand it. */
export function ModerationNote() {
  return (
    <p className="flex items-start gap-2 border border-taupe/40 px-3 py-2.5 font-mono text-[0.6875rem] leading-relaxed text-taupe">
      <ShieldAlert size={13} className="mt-px shrink-0 text-taupe-2" />
      <span>
        Reports go to a moderator, never to the person you reported. Blocking hides both
        directions and deletes nothing — the wall keeps its record.
      </span>
    </p>
  );
}
