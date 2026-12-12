"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Newspaper,
  Users,
  PenLine,
  User,
  LogOut,
  FileText,
  DoorOpen,
  Bookmark,
  Contact,
} from "lucide-react";
import { Wordmark } from "./Marks";
import { api, clearToken, useSession } from "@/lib/session";
import { Notices } from "./Notices";
import { setSafeMode, useSafeMode } from "@/lib/safe-mode";
import { toast } from "./toast";

type Item = {
  idx: string;
  href: string;
  label: string;
  short: string;
  Icon: typeof Newspaper;
  open: boolean;
  mobile: boolean;
};

const NAV: Item[] = [
  { idx: "01", href: "/wall", label: "The Wall", short: "Wall", Icon: Newspaper, open: true, mobile: true },
  { idx: "02", href: "/circles", label: "Circles", short: "Circles", Icon: Users, open: true, mobile: true },
  { idx: "03", href: "/pocket", label: "My Pocket", short: "Pocket", Icon: Bookmark, open: false, mobile: true },
  { idx: "04", href: "/stories", label: "My Stories", short: "Stories", Icon: FileText, open: false, mobile: false },
  { idx: "05", href: "/compose", label: "Post", short: "Post", Icon: PenLine, open: false, mobile: true },
  { idx: "06", href: "/roll", label: "The Roll", short: "Roll", Icon: Contact, open: true, mobile: true },
  { idx: "07", href: "/profile", label: "Profile", short: "You", Icon: User, open: false, mobile: true },
];

function enterHref(href: string) {
  return `/enter?next=${encodeURIComponent(href)}`;
}

export function Sidebar({
  members,
  /** Resolved by the server for this request, so the rail paints correctly. */
  sessionHandle = null,
}: {
  members: number;
  sessionHandle?: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const safe = useSafeMode();
  const { status, handle, refresh } = useSession(sessionHandle);
  // decide on the client: the session lives in storage as well as a cookie, so
  // the rail is right even where the browser will not send cookies
  const authed = status === "in";
  const known = status !== "loading";

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    clearToken();
    toast("Signed out. The wall keeps nothing of yours.");
    refresh();
    router.push("/wall");
    router.refresh();
  }

  // while the session is still being validated, never flash "sign in" at
  // someone who is actually signed in
  const gated = (href: string) =>
    known && !authed ? enterHref(href) : href;

  const mobileItems = NAV.filter((i) => i.mobile);

  return (
    <>
      {/* ── desktop rail: separated by the hard vertical rule ── */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-taupe/35 bg-corridor-2 lg:flex">
        <div className="border-b border-taupe/30 px-6 py-6">
          <Link href="/wall" className="block">
            <Wordmark />
          </Link>
          <p className="label mt-3 text-taupe">
            {authed ? "anonymous since 2019" : "reading · not signed in"}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto py-3">
          {NAV.map(({ idx, href, label, Icon, open }) => {
            const target = open ? href : gated(href);
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={target}
                className={`group relative flex items-center gap-3 px-6 py-2.5 transition-colors ${
                  active ? "text-paper" : "text-taupe-2 hover:text-paper"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-mark"
                    className="absolute inset-y-0 left-0 w-[3px] bg-stamp"
                    transition={{ type: "spring", stiffness: 620, damping: 40 }}
                  />
                )}
                <span
                  className={`w-5 text-[0.625rem] tracking-widest ${
                    active ? "text-stamp" : "text-taupe/70"
                  }`}
                >
                  {idx}
                </span>
                <Icon size={15} strokeWidth={1.7} className="shrink-0" />
                <span className="label">{label}</span>
                {!authed && !open && (
                  <DoorOpen size={12} className="ml-auto shrink-0 text-taupe" />
                )}
              </Link>
            );
          })}

          {authed && (
            <div className="mt-2 border-t border-taupe/30 px-6 pt-3">
              <Notices variant="rail" />
            </div>
          )}
        </nav>

        <div className="border-t border-taupe/30 px-6 py-5">
          <button
            onClick={() => setSafeMode(!safe)}
            className="flex w-full items-center justify-between gap-2 py-1 text-left"
            aria-pressed={safe}
          >
            <span className="label text-taupe-2">safe mode</span>
            <span
              className={`relative h-4 w-8 border transition-colors ${
                safe ? "border-pine bg-pine/30" : "border-taupe/60 bg-corridor"
              }`}
            >
              <span
                className={`absolute top-[1px] h-[12px] w-[12px] transition-all ${
                  safe ? "left-[17px] bg-pine" : "left-[1px] bg-taupe"
                }`}
              />
            </span>
          </button>
          <p className="mt-2 text-[0.6875rem] leading-snug text-taupe">
            Blurs every story until you ask for it.
          </p>

          <div className="mt-5 border-t border-taupe/30 pt-4">
            {authed ? (
              <>
                <p className="label text-taupe">signed in as</p>
                <p className="mt-1 font-mono text-sm text-paper">@{handle}</p>
                <button
                  onClick={logout}
                  className="label mt-3 flex items-center gap-2 text-taupe-2 transition-colors hover:text-stamp"
                >
                  <LogOut size={13} strokeWidth={1.8} /> sign out
                </button>
              </>
            ) : (
              <>
                <p className="label text-taupe">reading as a stranger</p>
                <p className="mt-1 font-mono text-sm text-taupe-2">anonymous</p>
                <Link
                  href="/enter"
                  className="label mt-3 inline-flex items-center gap-2 bg-stamp px-3 py-2 text-paper transition-colors hover:bg-stamp-dim"
                >
                  <DoorOpen size={13} strokeWidth={2} /> enter the wall
                </Link>
                <p className="mt-2 text-[0.6875rem] leading-snug text-taupe">
                  Sign in to mark &ldquo;I&apos;ve been here&rdquo;, reply or post.
                </p>
              </>
            )}
          </div>
          <p className="label mt-4 text-taupe/70">{members} on the wall</p>
        </div>
      </aside>

      {/* ── mobile top bar ── */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-taupe/35 bg-corridor/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/wall">
          <Wordmark />
        </Link>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSafeMode(!safe)}
            className={`label border px-2 py-1 ${
              safe ? "border-pine text-pine" : "border-taupe/50 text-taupe-2"
            }`}
            aria-pressed={safe}
          >
            safe
          </button>
          {authed ? (
            <>
              <span className="hidden font-mono text-xs text-taupe-2 sm:inline">
                {known ? `@${handle}` : "…"}
              </span>
              <Notices variant="bar" />
              <button onClick={logout} aria-label="Sign out" className="text-taupe-2">
                <LogOut size={16} strokeWidth={1.8} />
              </button>
            </>
          ) : (
            <Link
              href="/enter"
              className="label border border-stamp px-2 py-1 text-stamp transition-colors hover:bg-stamp hover:text-paper"
            >
              join
            </Link>
          )}
        </div>
      </header>

      {/* ── mobile bottom bar ── */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-taupe/40 bg-corridor-2 lg:hidden">
        {mobileItems.map(({ href, short, label, Icon, open }) => {
          const target = open ? href : gated(href);
          const active = pathname === href || pathname.startsWith(href + "/");
          const isCompose = href === "/compose";
          return (
            <Link
              key={href}
              href={target}
              aria-label={label}
              className={`flex flex-col items-center gap-1 py-2.5 ${
                active ? "text-paper" : "text-taupe"
              }`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center ${
                  isCompose ? "bg-stamp text-paper" : active ? "text-stamp" : ""
                }`}
              >
                <Icon size={16} strokeWidth={1.8} />
              </span>
              <span className="label text-[0.5rem] tracking-[0.1em]">{short}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
