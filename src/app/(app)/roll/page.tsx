import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { getMembers } from "@/lib/queries";
import { RollList } from "@/components/RollList";

export const dynamic = "force-dynamic";

export default async function RollPage() {
  const user = await getCurrentUser();
  await ensureSeeded();
  const members = await getMembers(user?.id ?? null);

  const withStories = members.filter((m) => m.stories > 0).length;

  return (
    <div>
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
            {members.length} members · {withStories} have posted.
          </span>{" "}
          You can read anyone&apos;s public slips from here, but you cannot follow them, count
          them, or rank them.
        </p>
      </div>

      <RollList members={members} />
    </div>
  );
}
