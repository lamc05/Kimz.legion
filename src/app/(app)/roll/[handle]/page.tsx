import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { getFeed, getMember, getMembers } from "@/lib/queries";
import { Feed } from "@/components/Feed";
import { stampDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MemberPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const user = await getCurrentUser();
  await ensureSeeded();

  const member = await getMember(handle, user?.id ?? null);
  if (!member) notFound();

  const posts = await getFeed({ kind: "author", handle }, {
    sort: "latest",
    viewerId: user?.id ?? null,
  });

  const all = await getMembers(user?.id ?? null);
  const index = all.findIndex((m) => m.handle === handle);
  const prev = index > 0 ? all[index - 1] : null;
  const next = index >= 0 && index < all.length - 1 ? all[index + 1] : null;

  return (
    <div>
      <div className="mb-8 flex items-center justify-between gap-4">
        <Link
          href="/roll"
          className="label inline-flex items-center gap-2 text-taupe transition-colors hover:text-paper"
        >
          <ArrowLeft size={13} /> the roll
        </Link>
        <div className="flex items-center gap-4">
          {prev && (
            <Link
              href={`/roll/${prev.handle}`}
              className="label text-taupe transition-colors hover:text-paper"
            >
              ← @{prev.handle}
            </Link>
          )}
          {next && (
            <Link
              href={`/roll/${next.handle}`}
              className="label text-taupe transition-colors hover:text-paper"
            >
              @{next.handle} →
            </Link>
          )}
        </div>
      </div>

      <div className="mb-10 border-b border-taupe/35 pb-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <p className="label text-stamp">
              member since {stampDate(member.joinedAt)}
              {member.isYou && " · this is you"}
            </p>
            <h1 className="mt-3 font-mono text-[2.4rem] font-medium leading-none tracking-tight text-paper sm:text-[3.2rem]">
              @{member.handle}
            </h1>
            <p className="mt-4 font-body text-[1.125rem] leading-relaxed text-taupe-2">
              {member.note || "No line about themselves."}
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-px bg-taupe/30">
            <Cell n={member.stories} l="slips" />
            <Cell n={member.replies} l="replies" />
            <Cell n={member.heldReceived} l="held" />
          </dl>
        </div>

        {member.carries.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-1.5">
            <span className="label mr-1 text-taupe">carries</span>
            {member.carries.map((c) => (
              <span key={c} className="label border border-taupe/50 px-2 py-1 text-taupe-2">
                {c}
              </span>
            ))}
          </div>
        )}
      </div>

      <Feed
        initial={posts}
        scope="mine"
        heading={`Slips by @${member.handle}`}
        nextPath={`/roll/${handle}`}
        emptyAction={
          <Link href="/roll" className="label bg-ink px-3 py-2 text-paper transition-colors hover:bg-stamp">
            back to the roll
          </Link>
        }
      />
    </div>
  );
}

function Cell({ n, l }: { n: number; l: string }) {
  return (
    <div className="bg-corridor-2 px-4 py-3">
      <dt className="font-display text-[2rem] leading-none text-paper tabular-nums">{n}</dt>
      <dd className="label mt-1 text-taupe">{l}</dd>
    </div>
  );
}
