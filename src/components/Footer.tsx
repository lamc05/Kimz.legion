import Link from "next/link";

/**
 * Copyright and credits. Rendered on every surface of the app — the reading
 * wall, the members area and the entrance — so attribution travels with the
 * work rather than hiding in a repository file.
 */
export function Footer({ compact = false }: { compact?: boolean }) {
  const year = 2026;

  return (
    <footer
      className={`border-t border-taupe/30 ${
        compact ? "px-5 py-6 sm:px-10" : "mx-auto w-full max-w-[1120px] px-4 pb-28 pt-8 sm:px-8 lg:pb-10"
      }`}
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-md">
          <p className="label text-taupe">kimz legion</p>
          <p className="mt-2 font-body text-[0.9375rem] leading-relaxed text-taupe-2">
            Nothing here is therapy. Everything here is true.
          </p>
        </div>

        <div className="lg:text-right">
          <p className="label text-taupe">the people behind it</p>
          <ul className="mt-2 space-y-1 font-mono text-[0.8125rem] leading-relaxed text-taupe-2">
            <li>
              <span className="text-taupe">Owner — </span>
              <span className="text-paper">Lameck Chim</span>
            </li>
            <li>
              <span className="text-taupe">Co-Executive Developer — </span>
              <span className="text-paper">Annylove</span>
            </li>
            <li>
              <span className="text-taupe">Co-Developer — </span>
              <span className="text-paper">Restitutaa Kimath</span>
            </li>
          </ul>
        </div>

        <div className="lg:text-right">
          <p className="label text-taupe">the rooms</p>
          <nav className="mt-2 flex flex-wrap gap-x-4 gap-y-1 lg:justify-end">
            <Link href="/wall" className="font-mono text-[0.8125rem] text-taupe-2 hover:text-paper">
              the wall
            </Link>
            <Link href="/circles" className="font-mono text-[0.8125rem] text-taupe-2 hover:text-paper">
              circles
            </Link>
            <Link href="/roll" className="font-mono text-[0.8125rem] text-taupe-2 hover:text-paper">
              the roll
            </Link>
          </nav>
        </div>
      </div>

      <div className="mt-7 border-t border-taupe/30 pt-5">
        <p className="label text-taupe/80">
          © {year} Lameck Chim. All rights reserved.
        </p>
        <p className="label mt-1.5 text-taupe/60">
          Written and built by Lameck Chim, Annylove (co-executive developer) and Restitutaa Kimath
          (co-developer).
        </p>
        <p className="label mt-1.5 text-taupe/50">
          Not an emergency service. If you are in danger, contact your local emergency number.
        </p>
      </div>
    </footer>
  );
}
