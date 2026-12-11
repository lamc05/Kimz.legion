import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthPanel } from "@/components/AuthPanel";
import { Footer } from "@/components/Footer";
import { Wordmark } from "@/components/Marks";

export const dynamic = "force-dynamic";

const PROOF = [
  { n: "15", l: "stories pinned tonight" },
  { n: "6", l: "circles you can walk into" },
  { n: "0", l: "names, faces or profiles" },
];

export default async function EnterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getCurrentUser();
  const { next } = await searchParams;
  // never bounce back into this page or to the root redirect
  const target =
    next && next.startsWith("/") && !next.startsWith("/enter") && next !== "/"
      ? next
      : "/wall";
  if (user) redirect(target);

  return (
    <div className="flex min-h-dvh flex-col">
    <div className="grid flex-1 lg:grid-cols-[1.05fr_1fr]">
      {/* ── left: the corridor ── */}
      <section className="relative flex min-h-[62vh] flex-col justify-between overflow-hidden border-b border-taupe/35 px-5 py-8 sm:px-10 lg:min-h-dvh lg:border-b-0 lg:border-r">
        <img
          src="/images/corridor.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-corridor via-corridor/75 to-corridor/40" />
        <div className="absolute inset-0 bg-gradient-to-r from-corridor/85 via-transparent to-corridor/60" />

        <header className="relative flex items-center justify-between gap-4">
          <Wordmark />
          <span className="label text-taupe">est. 2019 · anonymous</span>
        </header>

        <div className="relative mt-14 max-w-xl">
          <p className="label text-stamp">a wall, not a feed</p>
          <h1 className="mt-4 font-display text-[3.6rem] uppercase leading-[0.84] tracking-[0.01em] text-paper sm:text-[5.4rem] lg:text-[6rem]">
            Say the thing
            <br />
            you say at
            <br />
            <span className="text-stamp">three in the morning</span>
          </h1>
          <p className="mt-6 max-w-lg font-body text-[1.125rem] leading-relaxed text-taupe-2">
            Kimz Legion is an anonymous wall for hardship — grief, money, relapse, the night
            shift, the visa, the parent who no longer knows your name. No profiles. No likes.
            One mark that matters: <em className="text-paper not-italic">I&apos;ve been here</em>.
          </p>
        </div>

        <dl className="relative mt-14 grid max-w-lg grid-cols-3 gap-px border-t border-taupe/40 pt-5">
          {PROOF.map((p) => (
            <div key={p.l}>
              <dt className="font-display text-[2.4rem] leading-none text-paper tabular-nums">
                {p.n}
              </dt>
              <dd className="label mt-1.5 text-taupe">{p.l}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── right: the sign-in slip ── */}
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-3">
            <span className="label text-taupe">members entrance</span>
            <span className="h-px flex-1 bg-taupe/40" />
          </div>

          <AuthPanel next={target} />

          <div className="mt-8 border border-taupe/40 p-4">
            <p className="label text-stamp">walk through without an account</p>
            <p className="mt-2 font-mono text-[0.8125rem] leading-relaxed text-taupe-2">
              read everything on the wall without signing in
              <br />
              <a href="/wall" className="text-paper underline decoration-taupe underline-offset-4 hover:text-stamp hover:decoration-stamp">
                → back to the wall
              </a>
            </p>
          </div>

          <p className="mt-6 font-body text-[0.9375rem] leading-relaxed text-taupe">
            Not a crisis line. If you are in danger tonight, please call your local emergency
            number — the wall will still be here afterwards.
          </p>
        </div>
      </section>
    </div>
      <Footer compact />
    </div>
  );
}
