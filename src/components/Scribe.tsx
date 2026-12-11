"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, Tags, StickyNote, MessageSquare, HelpCircle, Lock } from "lucide-react";
import { toast } from "./toast";
import { api } from "@/lib/session";

type Mode = "model" | "local";
type Result = {
  mode: Mode;
  model?: string | null;
  findings?: { type: string; label: string; sample: string }[];
  note?: string;
  tags?: string[];
  prompts?: string[];
  reply?: string;
  crisis?: boolean;
};
type Turn = { role: "user" | "assistant"; content: string };

const ACTIONS = [
  { key: "guard", label: "find names", Icon: ShieldCheck },
  { key: "tags", label: "suggest tags", Icon: Tags },
  { key: "note", label: "content note", Icon: StickyNote },
  { key: "continue", label: "help me continue", Icon: HelpCircle },
  { key: "talk", label: "talk it through", Icon: MessageSquare },
] as const;

export function Scribe({
  body,
  onTag,
  onNote,
}: {
  body: string;
  onTag: (tag: string) => void;
  onNote: (label: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ key: string; data: Result } | null>(null);
  const [history, setHistory] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState<string>("inkling-2-mini");
  const [configured, setConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    api("/api/ai/scribe")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d) {
          setModel(String(d.model ?? model));
          setConfigured(!!d.configured);
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(key: string, payloadBody?: string) {
    if (busy) return;
    const text = payloadBody ?? body;
    if (!text.trim()) {
      toast("Write something first — the Scribe reads what you write.");
      return;
    }
    setBusy(key);
    try {
      const res = await api("/api/ai/scribe", {
        method: "POST",
        body: JSON.stringify({
          action: key,
          body: text,
          history: key === "talk" ? history : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "The Scribe is unavailable.");
      if (data.model) setModel(String(data.model));
      setResult({ key, data: data as Result });
      if (key === "talk") {
        setHistory((h) => [
          ...h,
          { role: "user", content: text.slice(-900) },
          { role: "assistant", content: String(data.reply ?? "") },
        ]);
        setInput("");
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "The Scribe is unavailable.", "alert");
    } finally {
      setBusy(null);
    }
  }

  const data = result?.data;
  const pillClass =
    configured === null
      ? "border-taupe/60 text-taupe"
      : configured
        ? "border-pine text-pine"
        : "border-taupe/60 text-taupe";

  return (
    <aside className="border border-taupe/45 bg-corridor-2 lg:sticky lg:top-6">
      <div className="flex items-baseline justify-between gap-2 border-b border-taupe/40 px-4 py-3">
        <span className="font-display text-[1.4rem] uppercase tracking-wide text-paper">
          The Scribe
        </span>
        <span
          className={`label border px-1.5 py-1 ${pillClass}`}
          title={
            configured
              ? `Answers come from ${model}`
              : "No model key configured — running on built-in heuristics"
          }
        >
          {configured === null ? "…" : configured ? model : "local heuristics"}
        </span>
      </div>

      <div className="px-4 py-4">
        <p className="flex items-start gap-2 font-body text-[0.9375rem] leading-relaxed text-taupe-2">
          <Lock size={13} className="mt-1 shrink-0 text-taupe" />
          Reads your draft before it goes up. Nothing here is posted, saved or seen by anyone on
          the wall.
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {ACTIONS.map(({ key, label, Icon }) => (
            <button
              key={key}
              onClick={() => run(key)}
              disabled={!!busy}
              className={`label flex items-center gap-1.5 border px-2.5 py-1.5 transition-colors disabled:opacity-50 ${
                result?.key === key
                  ? "border-paper bg-paper text-ink"
                  : "border-taupe/55 text-taupe-2 hover:border-paper/70 hover:text-paper"
              }`}
            >
              <Icon size={12} strokeWidth={2} />
              {busy === key ? "…" : label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {data && (
            <motion.div
              key={result!.key + (data.mode ?? "")}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="mt-4 border-t border-taupe/40 pt-4"
            >
              {result!.key === "guard" && (
                <div>
                  <p className="label mb-2 text-taupe">privacy scan</p>
                  {data.findings?.length ? (
                    <ul className="space-y-2">
                      {data.findings.map((f) => (
                        <li key={f.type + f.sample} className="flex items-center gap-2">
                          <span className="h-3.5 w-10 shrink-0 bg-ink ring-1 ring-stamp/60" />
                          <span className="font-mono text-[0.75rem] text-paper">{f.sample}</span>
                          <span className="label text-stamp">{f.label}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="font-body text-[0.9375rem] leading-relaxed text-taupe-2">
                      Nothing that could find a real person. You can pin it up.
                    </p>
                  )}
                </div>
              )}

              {result!.key === "tags" && data.tags && (
                <div>
                  <p className="label mb-2 text-taupe">suggested — click to add</p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.tags.map((t) => (
                      <button
                        key={t}
                        onClick={() => onTag(t)}
                        className="label border border-taupe/55 px-2 py-1 text-taupe-2 transition-colors hover:border-stamp hover:text-stamp"
                      >
                        #{t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {result!.key === "note" && (
                <div>
                  <p className="label mb-2 text-taupe">content note</p>
                  {data.note ? (
                    <button
                      onClick={() => onNote(data.note!)}
                      className="label border border-stamp bg-stamp px-2.5 py-1.5 text-paper"
                    >
                      use “{data.note}”
                    </button>
                  ) : (
                    <p className="font-body text-[0.9375rem] text-taupe-2">
                      No content note needed for this one.
                    </p>
                  )}
                </div>
              )}

              {result!.key === "continue" && data.prompts && (
                <ul className="space-y-2">
                  {data.prompts.map((p) => (
                    <li
                      key={p}
                      className="border-l-2 border-stamp/70 pl-3 font-body text-[0.9375rem] leading-relaxed text-taupe-2"
                    >
                      {p}
                    </li>
                  ))}
                </ul>
              )}

              {result!.key === "talk" && data.reply && (
                <div>
                  <p className="label mb-2 text-taupe">
                    the scribe · {data.mode === "model" ? model : "offline"}
                  </p>
                  <p className="whitespace-pre-line font-body text-[1rem] leading-[1.65] text-paper">
                    {data.reply}
                  </p>
                  {data.crisis && (
                    <p className="mt-3 border border-stamp bg-stamp/15 px-3 py-2 font-mono text-[0.75rem] leading-relaxed text-paper">
                      This is not an emergency service. If you are in danger, contact your local
                      emergency number or a crisis line tonight.
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {history.length > 0 && (
          <div className="mt-4 border-t border-taupe/40 pt-3">
            <div className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && input.trim()) {
                    e.preventDefault();
                    run("talk", input.trim());
                  }
                }}
                placeholder="say more…"
                className="min-w-0 flex-1 border border-taupe/50 bg-corridor px-2.5 py-2 font-mono text-xs text-paper outline-none placeholder:text-taupe focus:border-paper/70"
              />
              <button
                onClick={() => input.trim() && run("talk", input.trim())}
                disabled={!!busy || !input.trim()}
                className="label bg-paper px-3 py-2 text-ink transition-colors hover:bg-stamp hover:text-paper disabled:opacity-50"
              >
                send
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
