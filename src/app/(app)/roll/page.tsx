import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { countMembers, getMembers, ROLL_PAGE_SIZE } from "@/lib/queries";
import { RollList } from "@/components/RollList";
import { pageMeta, pageJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return pageMeta({
    title: "The Roll — everyone who has written here",
    description:
      "Every anonymous member of Kimz Legion, by handle only. No photographs, no surnames, no locations — read anyone's public slips without following, counting or ranking them.",
    path: "/roll",
  });
}

export default async function RollPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getCurrentUser();
  await ensureSeeded();

  const { page: raw } = await searchParams;
  const total = await countMembers();
  const totalPages = Math.max(1, Math.ceil(total / ROLL_PAGE_SIZE));
  const page = Math.min(Math.max(Number.parseInt(raw ?? "1", 10) || 1, 1), totalPages);

  const members = await getMembers(user?.id ?? null, {
    limit: ROLL_PAGE_SIZE,
    offset: (page - 1) * ROLL_PAGE_SIZE,
  });

  const withStories = members.filter((m) => m.stories > 0).length;

  const jsonLd = pageJsonLd({
    name: "The Roll — Kimz Legion",
    description: "Every anonymous member of the wall, listed by handle only.",
    path: "/roll",
    type: "CollectionPage",
  });

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <div className="mb-10 grid gap-6 border-b border-taupe/35 pb-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <div>
          <p className="label text-stamp">everyone who has written here</p>
          <h1 className="mt-3 font-display text-[3.2rem] uppercase leading-[0.86] tracking-[0.01em] text-paper sm:text-[4.6rem]">
            The Roll
          </h1>
        </div>
        <p className="font-body text-[1.0625rem] leading-relaxed text-taupe-2 lg:pb-2">
          Handles only — no photographs, no surnames, no locations.{" "}
          <span className="font-mono text-xs text-taupe">
            {total.toLocaleString()} members · {withStories} have posted on this page.
          </span>{" "}
          You can read anyone&apos;s public slips from here, but you cannot follow them, count
          them, or rank them.
        </p>
      </div>

      <RollList members={members} />

      {totalPages > 1 && (
        <nav className="mt-10 flex items-center justify-between gap-4 border-t border-taupe/35 pt-5">
          {page > 1 ? (
            <Link
              href={page > 2 ? `/roll?page=${page - 1}` : "/roll"}
              className="label flex items-center gap-2 border border-taupe/50 px-3 py-2.5 text-taupe-2 transition-colors hover:border-paper/70 hover:text-paper"
            >
              <ChevronLeft size={13} /> previous
            </Link>
          ) : (
            <span className="label text-taupe/40">start of the roll</span>
          )}

          <span className="label text-taupe">
            page {page} of {totalPages.toLocaleString()}
          </span>

          {page < totalPages ? (
            <Link
              href={`/roll?page=${page + 1}`}
              className="label flex items-center gap-2 border border-taupe/50 px-3 py-2.5 text-taupe-2 transition-colors hover:border-paper/70 hover:text-paper"
            >
              next <ChevronRight size={13} />
            </Link>
          ) : (
            <span className="label text-taupe/40">end of the roll</span>
          )}
        </nav>
      )}
    </div>
  );
}
