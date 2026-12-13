"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  CornerDownRight,
  Pencil,
  Trash2,
  X,
  Check,
  DoorOpen,
  Bookmark,
  BookmarkCheck,
} from "lucide-react";
import type { PostDTO } from "@/lib/queries";
import { padIndex, stampDate, timeAgo } from "@/lib/format";
import { HeldStamp } from "./Marks";
import { MediaView } from "./MediaView";
import { ReportButton } from "./Moderation";
import { toast } from "./toast";
import { useSafeMode } from "@/lib/safe-mode";
import { gateToEnter, type RouterLike } from "./gate";
import { api, useSession } from "@/lib/session";

function hashAngle(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return -20 + (h % 17); // -20deg .. -4deg
}

export function PostSlip({
  post,
  index,
  onChange,
  onTag,
  nextPath = "/wall",
}: {
  post: PostDTO;
  index: number;
  onChange: (next: PostDTO | null) => void;
  onTag?: (tag: string) => void;
  nextPath?: string;
}) {
  const router = useRouter();
  const { status } = useSession();
  const authed = status === "in";
  const gate = (message: string) =>
    gateToEnter(router as RouterLike, nextPath, message);
  const safe = useSafeMode();
  const [revealed, setRevealed] = useState(false);
  const [held, setHeld] = useState(post.heldByMe);
  const [heldCount, setHeldCount] = useState(post.heldCount);
  const [kept, setKept] = useState(post.savedByMe);
  const [showReplies, setShowReplies] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({
    title: post.title,
    body: post.body,
    tags: post.tags.join(", "),
    warning: post.warning,
    warningLabel: post.warningLabel,
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const blocked = !revealed && (post.warning || safe);
  const angle = useMemo(() => hashAngle(post.id), [post.id]);

  async function toggleHold() {
    if (!authed) {
      gate("Sign in to mark I’ve been here.");
      return;
    }
    const prevHeld = held;
    const prevCount = heldCount;
    setHeld(!prevHeld);
    setHeldCount(prevCount + (prevHeld ? -1 : 1));
    try {
      const res = await api(`/api/posts/${post.id}/hold`, { method: "POST" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setHeld(data.held);
      setHeldCount(data.heldCount);
      onChange({ ...post, heldByMe: data.held, heldCount: data.heldCount });
      if (data.held) toast("Marked. Someone else has stood here.");
    } catch {
      setHeld(prevHeld);
      setHeldCount(prevCount);
      toast("Could not reach the wall. Try again.", "alert");
    }
  }

  async function toggleKeep() {
    if (!authed) {
      gate("Sign in to keep a slip.");
      return;
    }
    const prev = kept;
    setKept(!prev);
    try {
      const res = await api("/api/saves", {
        method: "POST",
        body: JSON.stringify({ postId: post.id }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setKept(data.saved);
      onChange({ ...post, savedByMe: data.saved });
      toast(data.saved ? "Kept. It is in your pocket." : "Taken out of your pocket.");
    } catch {
      setKept(prev);
      toast("Could not update your pocket.", "alert");
    }
  }

  async function sendReply() {
    if (!authed) {
      gate("Sign in to reply.");
      return;
    }
    const text = replyText.trim();
    if (text.length < 2 || sending) return;
    setSending(true);
    const tempId = `tmp-${Date.now()}`;
    const optimistic: PostDTO = {
      ...post,
      heldByMe: held,
      heldCount,
      replyCount: post.replyCount + 1,
      replies: [
        ...post.replies,
        {
          id: tempId,
          body: text,
          createdAt: new Date().toISOString(),
          authorHandle: "you",
          isMine: true,
        },
      ],
    };
    onChange(optimistic);
    setReplyText("");
    try {
      const res = await api(`/api/posts/${post.id}/replies`, {
        method: "POST",
        body: JSON.stringify({ body: text }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      onChange(data.post as PostDTO);
      toast("Reply posted.");
    } catch {
      onChange(post);
      setReplyText(text);
      toast("Reply did not send.", "alert");
    } finally {
      setSending(false);
    }
  }

  async function removeReply(id: string) {
    const snapshot = post;
    onChange({
      ...post,
      replyCount: Math.max(0, post.replyCount - 1),
      replies: post.replies.filter((r) => r.id !== id),
    });
    try {
      const res = await api(`/api/replies/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast("Reply removed.");
    } catch {
      onChange(snapshot);
      toast("Could not remove that reply.", "alert");
    }
  }

  async function saveEdit() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await api(`/api/posts/${post.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: draft.title,
          body: draft.body,
          tags: draft.tags.split(",").map((t) => t.trim()).filter(Boolean),
          warning: draft.warning,
          warningLabel: draft.warningLabel,
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      onChange(data.post as PostDTO);
      setEditing(false);
      toast("Story updated.");
    } catch {
      toast("Could not save those changes.", "alert");
    } finally {
      setBusy(false);
    }
  }

  async function removePost() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await api(`/api/posts/${post.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      onChange(null);
      toast("Story taken down.");
    } catch {
      setBusy(false);
      setConfirmDelete(false);
      toast("Could not delete that story.", "alert");
    }
  }

  return (
    <motion.article
      id={`post-${post.id}`}
      layout="position"
      initial={{ opacity: 0, y: -14, rotate: -0.5 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 26, delay: Math.min(index, 8) * 0.035 }}
      className="relative scroll-mt-24 pb-10 sm:pb-12"
    >
      <span
        aria-hidden
        className="absolute -left-10 top-1 w-10 pr-2 text-right font-mono text-[0.6875rem] tracking-widest text-taupe/80 sm:-left-16 sm:w-16 sm:pr-4 sm:text-xs md:-left-20 md:w-20"
      >
        {padIndex(index)}
      </span>

      <div className="slip grain relative border border-ink/15 px-4 py-5 sm:px-7 sm:py-6">
        {/* header */}
        <div
          className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-ink/20 pb-3 ${
            held ? "pr-20 sm:pr-28" : ""
          }`}
        >
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-mono text-[0.8125rem] font-medium text-ink">
              @{post.authorHandle}
            </span>
            <span className="label text-ink/45">{stampDate(post.createdAt)}</span>
            <span className="label text-ink/35">{timeAgo(post.createdAt)}</span>
          </div>
          <div className="flex items-center gap-3">
            {post.circleName && (
              <Link
                href={`/circles/${post.circleSlug}`}
                className="label border border-ink/30 px-2 py-1 text-ink/70 transition-colors hover:border-stamp hover:text-stamp"
              >
                {post.circleName}
              </Link>
            )}
            {post.isMine && (
              <span className="label bg-stamp px-2 py-1 text-paper">yours</span>
            )}
          </div>
        </div>

        {post.title && !editing && (
          <h3 className="mt-4 font-display text-[1.9rem] uppercase leading-[0.94] tracking-[0.02em] text-ink sm:text-[2.4rem]">
            {post.title}
          </h3>
        )}

        {/* body / redaction */}
        {editing ? (
          <div className="mt-4 space-y-3">
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="Title (optional)"
              maxLength={140}
              className="w-full border border-ink/30 bg-paper-2/60 px-3 py-2 font-mono text-sm text-ink outline-none placeholder:text-ink/40 focus:border-stamp"
            />
            <textarea
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              rows={8}
              className="w-full border border-ink/30 bg-paper-2/60 px-3 py-2 font-body text-[1.0625rem] leading-relaxed text-ink outline-none focus:border-stamp"
            />
            <input
              value={draft.tags}
              onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
              placeholder="tags, comma separated"
              className="w-full border border-ink/30 bg-paper-2/60 px-3 py-2 font-mono text-sm text-ink outline-none placeholder:text-ink/40 focus:border-stamp"
            />
            <label className="flex items-center gap-2 font-mono text-xs text-ink/70">
              <input
                type="checkbox"
                checked={draft.warning}
                onChange={(e) => setDraft({ ...draft, warning: e.target.checked })}
                className="h-3.5 w-3.5 accent-[#C4342A]"
              />
              has a content note
            </label>
            {draft.warning && (
              <input
                value={draft.warningLabel}
                onChange={(e) => setDraft({ ...draft, warningLabel: e.target.value })}
                placeholder="what should people expect?"
                className="w-full border border-ink/30 bg-paper-2/60 px-3 py-2 font-mono text-sm text-ink outline-none placeholder:text-ink/40 focus:border-stamp"
              />
            )}
            <div className="flex gap-2">
              <button
                onClick={saveEdit}
                disabled={busy}
                className="label flex items-center gap-2 bg-ink px-3 py-2 text-paper disabled:opacity-50"
              >
                <Check size={13} /> {busy ? "saving" : "save"}
              </button>
              <button
                onClick={() => setEditing(false)}
                className="label flex items-center gap-2 border border-ink/30 px-3 py-2 text-ink/70"
              >
                <X size={13} /> cancel
              </button>
            </div>
          </div>
        ) : blocked ? (
          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-3 bg-ink px-4 py-3">
              <span className="label text-paper/60">content note</span>
              <span className="font-mono text-sm text-paper">
                {post.warning ? post.warningLabel || "read with care" : "safe mode is on"}
              </span>
              <button
                onClick={() => setRevealed(true)}
                className="label ml-auto border border-paper/40 px-2 py-1 text-paper transition-colors hover:border-stamp hover:bg-stamp"
              >
                reveal
              </button>
            </div>
            <div className="mt-2 h-24 border border-dashed border-ink/25 bg-paper-2/70" />
          </div>
        ) : (
          <div className="mt-4">
            <p className="whitespace-pre-line font-body text-[1.0625rem] leading-[1.72] text-ink sm:text-[1.125rem]">
              {post.body}
            </p>
            {(post.warning || safe) && (
              <button
                onClick={() => setRevealed(false)}
                className="label mt-3 text-ink/45 underline decoration-ink/30 underline-offset-4 hover:text-stamp"
              >
                hide again
              </button>
            )}
          </div>
        )}

        {!editing && post.media.length > 0 && <MediaView items={post.media} />}

        {/* tags */}
        {!editing && post.tags.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {post.tags.map((t) => (
              <button
                key={t}
                onClick={() => onTag?.(t)}
                className="label border border-ink/25 px-2 py-1 text-ink/60 transition-colors hover:border-stamp hover:text-stamp"
              >
                #{t}
              </button>
            ))}
          </div>
        )}

        {/* actions */}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-ink/20 pt-4">
          <button
            onClick={toggleHold}
            aria-pressed={held}
            className={`label flex items-center gap-2 border px-3 py-2 transition-colors ${
              held
                ? "border-stamp bg-stamp text-paper"
                : "border-ink/30 text-ink/70 hover:border-stamp hover:text-stamp"
            }`}
          >
            I&apos;VE BEEN HERE
            <span className="font-mono text-[0.75rem] tabular-nums">{heldCount}</span>
          </button>

          <button
            onClick={() => setShowReplies((s) => !s)}
            className="label flex items-center gap-2 text-ink/70 transition-colors hover:text-stamp"
          >
            <CornerDownRight size={14} strokeWidth={1.8} />
            replies <span className="font-mono text-[0.75rem] tabular-nums">{post.replyCount}</span>
          </button>

          <button
            onClick={toggleKeep}
            aria-pressed={kept}
            className={`label flex items-center gap-1.5 transition-colors ${
              kept ? "text-stamp" : "text-ink/55 hover:text-ink"
            }`}
            title={kept ? "In your pocket" : "Keep this slip"}
          >
            {kept ? <BookmarkCheck size={14} strokeWidth={2} /> : <Bookmark size={14} strokeWidth={1.8} />}
            {kept ? "kept" : "keep"}
          </button>

          {!post.isMine && !editing && (
            <span className="ml-auto">
              <ReportButton targetType="post" targetId={post.id} />
            </span>
          )}

          {post.isMine && !editing && (
            <div className="ml-auto flex items-center gap-4">
              <button
                onClick={() => setEditing(true)}
                className="label flex items-center gap-1.5 text-ink/60 hover:text-ink"
              >
                <Pencil size={13} /> edit
              </button>
              <button
                onClick={() =>
                  confirmDelete ? removePost() : setConfirmDelete(true)
                }
                onBlur={() => setConfirmDelete(false)}
                className={`label flex items-center gap-1.5 ${
                  confirmDelete ? "bg-stamp px-2 py-1 text-paper" : "text-ink/60 hover:text-stamp"
                }`}
              >
                <Trash2 size={13} /> {confirmDelete ? "confirm" : "delete"}
              </button>
            </div>
          )}
        </div>

        {/* the stamp — the moment */}
        <AnimatePresence>
          {held && (
            <motion.div
              key="stamp"
              initial={{ scale: 1.55, opacity: 0, rotate: angle - 12 }}
              animate={{ scale: 1, opacity: 0.92, rotate: angle }}
              exit={{ scale: 0.85, opacity: 0, transition: { duration: 0.18 } }}
              transition={{ type: "spring", stiffness: 700, damping: 24, mass: 0.7 }}
              className="pointer-events-none absolute -top-3 right-1 origin-top-right scale-[0.68] sm:-top-4 sm:right-3 sm:scale-90 md:scale-100"
              aria-hidden
            >
              <HeldStamp size={104} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* replies */}
        <AnimatePresence initial={false}>
          {showReplies && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24 }}
              className="overflow-hidden"
            >
              <div className="mt-5 border-l-2 border-ink/20 pl-4 sm:pl-5">
                <p className="label mb-3 text-ink/45">
                  {post.replies.length === 0
                    ? "no one has answered yet"
                    : `${post.replies.length} ${post.replies.length === 1 ? "reply" : "replies"}`}
                </p>

                <div className="space-y-4">
                  {post.replies.map((r) => (
                    <motion.div
                      key={r.id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="group"
                    >
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-[0.8125rem] font-medium text-ink">
                          @{r.authorHandle}
                        </span>
                        <span className="label text-ink/40">{timeAgo(r.createdAt)}</span>
                        {!r.isMine && (
                          <span className="ml-auto">
                            <ReportButton targetType="reply" targetId={r.id} compact />
                          </span>
                        )}
                        {r.isMine && (
                          <button
                            onClick={() => removeReply(r.id)}
                            className="label ml-auto text-ink/40 opacity-0 transition group-hover:opacity-100 hover:text-stamp focus:opacity-100"
                          >
                            delete
                          </button>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-line font-body text-[1rem] leading-[1.65] text-ink/90">
                        {r.body}
                      </p>
                    </motion.div>
                  ))}
                </div>

                {authed ? (
                  <div className="mt-5 flex gap-2">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          sendReply();
                        }
                      }}
                      placeholder="You have been here too — say so."
                      className="min-w-0 flex-1 border border-ink/30 bg-paper-2/60 px-3 py-2 font-body text-[1rem] text-ink outline-none placeholder:font-mono placeholder:text-[0.8125rem] placeholder:text-ink/40 focus:border-stamp"
                    />
                    <button
                      onClick={sendReply}
                      disabled={sending || replyText.trim().length < 2}
                      className="label shrink-0 bg-ink px-4 py-2 text-paper transition-colors hover:bg-stamp disabled:opacity-40"
                    >
                      {sending ? "…" : "reply"}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => gate("Sign in to reply.")}
                    className="label mt-5 flex w-full items-center justify-between border border-dashed border-ink/40 px-3 py-3 text-ink/60 transition-colors hover:border-stamp hover:text-stamp"
                  >
                    <span>sign in to say you’ve been here too</span>
                    <DoorOpen size={15} strokeWidth={1.8} />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.article>
  );
}
