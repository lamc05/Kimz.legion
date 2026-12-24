import { DoorOpen } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { getFeed } from "@/lib/queries";
import { Feed } from "@/components/Feed";
import { ShareWall } from "@/components/Share";
import { pageMeta, pageJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return pageMeta({
    title: "Things people only say at 3am",
    description:
      "An anonymous wall for hardship — grief, money, relapse, caregiving, burnout. Real stories from people who have been there, with no names, no profiles and no likes. Read first; you do not have to say anything back.",
    path: "/wall",
  });
}

export default async function WallPage() {
  const user = await getCurrentUser();
  await ensureSeeded();
  const posts = await getFeed({ kind: "wall" }, { sort: "latest", viewerId: user?.id ?? null });
  const authed = !!user;

  const jsonLd = pageJsonLd({
    name: "The wall — Kimz Legion",
    description:
      "Anonymous stories about grief, money, relapse, caregiving and burnout, written by people who have lived them.",
    path: "/wall",
    type: "CollectionPage",
  });

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <div className="mb-10 grid gap-6 border-b border-taupe/35 pb-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <div>
          <p className="label flex items-center gap-2 text-stamp">
            <span aria-hidden className="live-dot inline-block h-2 w-2 bg-stamp" />
            the wall · updated live
          </p>
          <h1 className="mt-3 font-display text-[3.2rem] uppercase leading-[0.86] tracking-[0.01em] text-paper sm:text-[4.6rem]">
            Things people
            <br />
            only say at 3am
          </h1>
        </div>
        <p className="font-body text-[1.0625rem] leading-relaxed text-taupe-2 lg:pb-2">
          No names. No photographs. No follower counts. Only what happened, and the people who
          have stood in the same place. Read first — you do not have to say anything back.
        </p>
      </div>

      {!authed && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border border-taupe/40 bg-corridor-2 px-4 py-4">
          <div>
            <p className="label text-paper">the wall is open — reading needs no account</p>
            <p className="mt-1.5 font-mono text-[0.8125rem] text-taupe">
              sign in to mark &ldquo;I&apos;ve been here&rdquo;, reply, keep slips or post your own
            </p>
          </div>
          <a
            href="/enter?next=%2Fwall"
            className="label flex items-center gap-2 bg-stamp px-4 py-3 text-paper transition-colors hover:bg-stamp-dim"
          >
            <DoorOpen size={14} strokeWidth={2} /> enter the wall
          </a>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-taupe/35 pb-5">
        <p className="label text-taupe">
          {posts.length} slip{posts.length === 1 ? "" : "s"} on the wall
        </p>
        <ShareWall />
      </div>

      <Feed
        initial={posts}
        scope="wall"
        heading="Latest slips"
        nextPath="/wall"
      />

      {/* closing plate — the house rules, printed */}
      <section className="mt-8 grid gap-px border border-taupe/35 bg-taupe/35 md:grid-cols-[0.85fr_1.15fr]">
        <div className="relative min-h-[220px] overflow-hidden bg-corridor-2">
          <img
            src="/images/zine.jpg"
            alt="A photocopied page with redaction bars and a smudged red stamp"
            className="absolute inset-0 h-full w-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-corridor/85 via-transparent to-transparent" />
          <p className="label absolute bottom-4 left-4 text-paper/80">copied, not published</p>
        </div>

        <div className="bg-corridor-2 p-6 sm:p-8">
          <p className="label text-stamp">the house rules</p>
          <ol className="mt-5 space-y-5">
            {[
              "No names, no employers, no addresses. If a sentence could find a real person, it does not go up.",
              "Nobody argues about who has it worse here. Comparison is the fastest way to make someone leave.",
              "“I've been here” is not a like. It is a witness mark. Use it only when it is true.",
            ].map((rule, i) => (
              <li key={i} className="flex gap-4 border-b border-taupe/30 pb-5 last:border-0 last:pb-0">
                <span className="font-mono text-[0.6875rem] tracking-widest text-stamp">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="font-body text-[1.0625rem] leading-relaxed text-taupe-2">{rule}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
