import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { getCircles, getFeed } from "@/lib/queries";
import { Feed } from "@/components/Feed";
import { JoinButton } from "@/components/CirclesBoard";
import { pageMeta, pageJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const circles = await getCircles(null);
  const circle = circles.find((c) => c.slug === slug);
  if (!circle) return pageMeta({ title: "Circle not found", description: "This circle is not on the wall.", path: `/circles/${slug}`, index: false });

  return pageMeta({
    title: circle.name,
    description: circle.blurb,
    path: `/circles/${circle.slug}`,
  });
}

export default async function CirclePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  await ensureSeeded();

  const circles = await getCircles(user?.id ?? null);
  const circle = circles.find((c) => c.slug === slug);
  if (!circle) notFound();

  const posts = await getFeed({ kind: "circle", slug }, {
    sort: "latest",
    viewerId: user?.id ?? null,
  });
  const authed = !!user;

  const jsonLd = pageJsonLd({
    name: circle.name,
    description: circle.blurb,
    path: `/circles/${circle.slug}`,
    type: "CollectionPage",
  });

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Link
        href="/circles"
        className="label mb-8 inline-flex items-center gap-2 text-taupe transition-colors hover:text-paper"
      >
        <ArrowLeft size={13} /> all circles
      </Link>

      <div className="mb-10 border-b border-taupe/35 pb-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <p className="label text-stamp">
              circle · {circle.memberCount} members · {circle.postCount} slips
            </p>
            <h1 className="mt-3 font-display text-[3rem] uppercase leading-[0.88] tracking-[0.01em] text-paper sm:text-[4.2rem]">
              {circle.name}
            </h1>
            <p className="mt-4 font-body text-[1.125rem] leading-relaxed text-taupe-2">
              {circle.blurb}
            </p>
          </div>
          <JoinButton
            circleId={circle.id}
            joined={circle.joined}
            memberCount={circle.memberCount}
            nextPath={`/circles/${slug}`}
          />
        </div>

        <div className="mt-7 flex flex-col gap-2 border-l-2 border-stamp pl-4 sm:flex-row sm:items-baseline sm:gap-4">
          <span className="label shrink-0 text-stamp">the rule</span>
          <p className="font-body text-[1.0625rem] italic leading-relaxed text-paper">
            {circle.rule}
          </p>
        </div>
      </div>

      <Feed
        initial={posts}
        scope={`circle:${slug}`}
        heading="Slips in this room"
        nextPath={`/circles/${slug}`}
        emptyAction={
          <a href="/compose" className="label bg-ink px-3 py-2 text-paper transition-colors hover:bg-stamp">
            pin one up
          </a>
        }
      />
    </div>
  );
}
