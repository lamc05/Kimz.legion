"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/moderation", label: "Moderation" },
  { href: "/admin/content", label: "Content" },
  { href: "/admin/members", label: "Members" },
  { href: "/admin/circles", label: "Circles" },
  { href: "/admin/media", label: "Media" },
  { href: "/admin/traffic", label: "Traffic" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/settings", label: "Settings" },
];

/** Section rail for the panel. Separate from the public sidebar on purpose:
 *  the panel is a different mode of the app with different navigation. */
export function AdminNav({ role, handle }: { role: string; handle: string }) {
  const pathname = usePathname();

  return (
    <div className="mb-6 border border-taupe/45 bg-corridor-2">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-taupe/40 px-4 py-3">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-2xl uppercase tracking-wide text-paper">
            Control room
          </span>
          <span className="label text-stamp">restricted</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="label text-taupe">
            @{handle} · {role}
          </span>
          <Link
            href="/wall"
            className="label border border-taupe/50 px-2.5 py-1.5 text-taupe-2 transition-colors hover:border-paper/70 hover:text-paper"
          >
            ← the wall
          </Link>
        </div>
      </div>

      <nav className="flex flex-wrap gap-1 p-2">
        {ITEMS.map((item) => {
          const active =
            item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`label px-3 py-2 transition-colors ${
                active
                  ? "bg-stamp text-paper"
                  : "text-taupe-2 hover:bg-corridor-3 hover:text-paper"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
