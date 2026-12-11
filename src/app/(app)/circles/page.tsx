import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { getCircles } from "@/lib/queries";
import { CirclesBoard } from "@/components/CirclesBoard";

export const dynamic = "force-dynamic";

export default async function CirclesPage() {
  const user = await getCurrentUser();
  await ensureSeeded();
  const circles = await getCircles(user?.id ?? null);

  const totalMembers = circles.reduce((sum, c) => sum + c.memberCount, 0);

  return (
    <div>
      <div className="mb-10 grid gap-6 border-b border-taupe/35 pb-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
        <div>
          <p className="label text-stamp">small rooms, on purpose</p>
          <h1 className="mt-3 font-display text-[3.2rem] uppercase leading-[0.86] tracking-[0.01em] text-paper sm:text-[4.6rem]">
            Circles
          </h1>
        </div>
        <p className="font-body text-[1.0625rem] leading-relaxed text-taupe-2 lg:pb-2">
          Six rooms, each with one rule that cannot be broken. Joining changes nothing about what
          you post publicly — it only decides whose slips you read first.{" "}
          <span className="font-mono text-xs text-taupe">{totalMembers} memberships held.</span>
        </p>
      </div>

      <CirclesBoard circles={circles} nextPath="/circles" />
    </div>
  );
}
