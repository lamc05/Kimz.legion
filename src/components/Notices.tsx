"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, CheckCheck } from "lucide-react";
import type { NoticeDTO } from "@/lib/queries";
import { timeAgo } from "@/lib/format";
import { api } from "@/lib/session";
import { toast } from "./toast";

export function Notices({ variant = "rail" }: { variant?: "rail" | "bar" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NoticeDTO[]>([]);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || loaded) return;
    let alive = true;
    api("/api/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data) return;
        setItems(data.items as NoticeDTO[]);
        setUnread(data.unread as number);
        setLoaded(true);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [open, loaded]);

  async function markAll() {
    setBusy(true);
    const snapshot = items;
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
    try {
      const res = await api("/api/notifications", {
        method: "POST",
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) throw new Error();
      toast("Notices cleared.");
    } catch {
      setItems(snapshot);
      toast("Could not clear notices.", "alert");
    } finally {
      setBusy(false);
    }
  }

  async function openNotice(n: NoticeDTO) {
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    setUnread((u) => Math.max(0, u - 1));
    setOpen(false);
    router.push(`/wall#post-${n.postId}`);
  }

  const placement =
    variant === "rail"
      ? "bottom-full left-0 mb-2 w-[290px]"
      : "top-full right-0 mt-2 w-[290px]";

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Notices, ${unread} unread`}
        className={`flex w-full items-center justify-between gap-2 py-1 text-left ${
          variant === "bar" ? "w-auto border border-taupe/50 px-2 py-1.5" : ""
        }`}
      >
        <span className="label flex items-center gap-2 text-taupe-2">
          <span className="relative">
            <Bell size={14} strokeWidth={1.8} />
            {unread > 0 && (
              <span className="absolute -right-2 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center bg-stamp px-0.5 font-mono text-[0.5625rem] leading-none text-paper">
                {unread}
              </span>
            )}
          </span>
          notices
        </span>
        {variant === "rail" && (
          <span className="font-mono text-[0.6875rem] tabular-nums text-taupe">{unread}</span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.16 }}
            className={`absolute z-50 border border-taupe/50 bg-corridor-3 shadow-[0_18px_50px_rgba(0,0,0,.6)] ${placement}`}
          >
            <div className="flex items-center justify-between border-b border-taupe/40 px-3 py-2">
              <span className="label text-taupe">notices</span>
              {unread > 0 && (
                <button
                  onClick={markAll}
                  disabled={busy}
                  className="label flex items-center gap-1 text-taupe-2 hover:text-paper disabled:opacity-50"
                >
                  <CheckCheck size={12} /> clear
                </button>
              )}
            </div>

            {!loaded ? (
              <div className="space-y-2 p-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-10 w-full" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <p className="p-4 font-body text-[0.9375rem] leading-relaxed text-taupe">
                Nothing yet. When someone answers one of your slips it lands here — still
                anonymous, still only a handle.
              </p>
            ) : (
              <ul className="max-h-[340px] overflow-y-auto">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      onClick={() => openNotice(n)}
                      className={`flex w-full flex-col gap-1 border-b border-taupe/30 px-3 py-3 text-left transition-colors hover:bg-corridor-2 ${
                        n.read ? "opacity-55" : ""
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {!n.read && <span className="h-1.5 w-1.5 shrink-0 bg-stamp" />}
                        <span className="font-mono text-[0.8125rem] text-paper">
                          @{n.actorHandle}
                        </span>
                        <span className="label text-taupe">{timeAgo(n.createdAt)}</span>
                      </span>
                      <span className="font-body text-[0.9375rem] leading-snug text-taupe-2">
                        replied to your story “{n.postTitle}”
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
