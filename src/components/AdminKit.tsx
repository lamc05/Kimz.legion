"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/session";
import { toast } from "./toast";

/* ── layout ─────────────────────────────────────────────────────────── */

export function Panel({
  title,
  meta,
  action,
  children,
  className = "",
}: {
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`border border-taupe/40 bg-corridor-2 ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-taupe/40 px-4 py-3">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-xl uppercase tracking-wide text-paper">{title}</h2>
          {meta && <span className="label text-taupe">{meta}</span>}
        </div>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: number | string;
  sub?: string;
  tone?: "neutral" | "alert" | "good";
}) {
  const colour =
    tone === "alert" ? "text-stamp" : tone === "good" ? "text-pine" : "text-paper";
  return (
    <div className="border border-taupe/40 bg-corridor-2 p-4">
      <p className="label text-taupe">{label}</p>
      <p className={`mt-1.5 font-display text-[2.6rem] leading-none tabular-nums ${colour}`}>
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
      {sub && <p className="label mt-1.5 text-taupe/80">{sub}</p>}
    </div>
  );
}

export function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  const map: Record<string, string> = {
    open: "border-stamp text-stamp",
    actioned: "border-pine text-pine",
    dismissed: "border-taupe/60 text-taupe",
    active: "border-pine text-pine",
    suspended: "border-stamp text-stamp",
    banned: "border-stamp bg-stamp text-paper",
    member: "border-taupe/60 text-taupe-2",
    moderator: "border-taupe text-paper",
    admin: "border-stamp bg-stamp/20 text-stamp",
    archived: "border-taupe/60 text-taupe",
  };
  return (
    <span className={`label border px-1.5 py-0.5 ${map[tone] ?? "border-taupe/60 text-taupe"}`}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="border border-dashed border-taupe/50 px-4 py-8 text-center font-body text-[1rem] text-taupe">
      {children}
    </p>
  );
}

export function Loading({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton h-11 w-full" />
      ))}
    </div>
  );
}

/* ── data ───────────────────────────────────────────────────────────── */

/** Fetches JSON with the session token attached, with error and retry states. */
export function useJson<T>(path: string, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    // deferred so this effect never calls setState synchronously
    const kick = window.setTimeout(() => setLoading(true), 0);
    api(path)
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          throw new Error("You do not have access to this area.");
        }
        return r.json();
      })
      .then((d) => {
        if (!alive) return;
        if (d?.error) throw new Error(String(d.error));
        setData(d as T);
        setError("");
      })
      .catch((e: Error) => {
        if (alive) setError(e.message || "Could not load that.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      window.clearTimeout(kick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick, ...deps]);

  return {
    data,
    error,
    loading,
    refresh: () => setTick((t) => t + 1),
    set: setData,
  };
}

/* ── controls ───────────────────────────────────────────────────────── */

export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  tone = "danger",
  disabled,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
  tone?: "danger" | "quiet";
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  // a two-step confirm: one accidental click must never delete anything
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 5000);
    return () => window.clearTimeout(t);
  }, [armed]);

  return (
    <button
      type="button"
      disabled={disabled || busy}
      onClick={async () => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setBusy(true);
        try {
          await onConfirm();
        } finally {
          setBusy(false);
          setArmed(false);
        }
      }}
      className={`label border px-2.5 py-1.5 transition-colors disabled:opacity-40 ${
        armed
          ? "border-stamp bg-stamp text-paper"
          : tone === "danger"
            ? "border-taupe/50 text-taupe-2 hover:border-stamp hover:text-stamp"
            : "border-taupe/50 text-taupe-2 hover:border-paper/70 hover:text-paper"
      }`}
    >
      {busy ? "…" : armed ? confirmLabel : label}
    </button>
  );
}

export async function action(
  path: string,
  body: unknown,
  method = "POST",
  okMessage: string,
): Promise<boolean> {
  try {
    const res = await api(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(String(data.error ?? "That did not work."));
    toast(okMessage);
    return true;
  } catch (err) {
    toast(err instanceof Error ? err.message : "That did not work.", "alert");
    return false;
  }
}

export function Pager({
  page,
  total,
  pageSize,
  onChange,
}: {
  page: number;
  total: number;
  pageSize: number;
  onChange: (n: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="label border border-taupe/50 px-3 py-2 text-taupe-2 disabled:opacity-40 hover:border-paper/70 hover:text-paper"
      >
        previous
      </button>
      <span className="label text-taupe tabular-nums">
        {page} / {pages.toLocaleString()}
      </span>
      <button
        type="button"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        className="label border border-taupe/50 px-3 py-2 text-taupe-2 disabled:opacity-40 hover:border-paper/70 hover:text-paper"
      >
        next
      </button>
    </div>
  );
}

export function Bar({ value, max, tone = "neutral" }: { value: number; max: number; tone?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full bg-corridor">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className={`h-2 ${tone === "alert" ? "bg-stamp" : tone === "good" ? "bg-pine" : "bg-taupe-2"}`}
      />
    </div>
  );
}

export function StatLink({
  href,
  label,
  value,
}: {
  href: string;
  label: string;
  value: number;
}) {
  return (
    <Link
      href={href}
      className="group flex items-baseline justify-between border-b border-taupe/30 py-2 transition-colors hover:text-paper"
    >
      <span className="label text-taupe group-hover:text-paper">{label}</span>
      <span className="font-mono text-sm tabular-nums text-paper">{value.toLocaleString()}</span>
    </Link>
  );
}
