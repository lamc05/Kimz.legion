"use client";

import { useState } from "react";
import { Share2, Check, Link2 } from "lucide-react";
import { toast } from "./toast";
import { useSession } from "@/lib/session";

/**
 * The referral link.
 *
 * Word of mouth is the honest growth engine for a community like this — a
 * person who has been helped is the only credible person to bring someone
 * else. This copies a link tagged with the member's own handle so the traffic
 * report shows which members actually brought readers.
 *
 * Stripped of the tag when there is no signed-in handle, so anonymous readers
 * share a clean link rather than a broken one.
 */
export function ShareWall({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const { handle } = useSession();

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const url = handle ? `${origin}/wall?ref=${handle}` : `${origin}/wall`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // clipboard permission can be denied; fall back to a prompt
      window.prompt("Copy this link:", url);
    }
    setCopied(true);
    toast(handle ? "Link copied — it will be counted as yours." : "Link copied.");
    window.setTimeout(() => setCopied(false), 2200);
  }

  async function share() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Kimz Legion — the wall",
          text: "An anonymous wall for the things people only say at 3am.",
          url,
        });
        return;
      } catch {
        /* user dismissed it; fall through to copying */
      }
    }
    await copy();
  }

  return (
    <div className={compact ? "inline-flex" : "flex flex-wrap items-center gap-2"}>
      <button
        type="button"
        onClick={share}
        className="label flex items-center gap-2 border border-taupe/50 px-3 py-2.5 text-taupe-2 transition-colors hover:border-paper/70 hover:text-paper"
      >
        {copied ? <Check size={13} className="text-pine" /> : <Share2 size={13} strokeWidth={1.8} />}
        {copied ? "copied" : "share the wall"}
      </button>
      {!compact && (
        <span className="label hidden text-taupe sm:inline">
          {handle ? `tagged as @${handle}` : "sign in to have it counted as yours"}
        </span>
      )}
      {!compact && (
        <span className="label flex items-center gap-1.5 text-taupe/70">
          <Link2 size={12} /> {handle ? `?ref=${handle}` : "clean link"}
        </span>
      )}
    </div>
  );
}
