import Link from "next/link";
import { Wordmark } from "@/components/Marks";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-corridor">
      <header className="border-b border-taupe/30 px-5 py-6 sm:px-10">
        <Wordmark />
      </header>

      <main className="flex flex-1 items-center px-5 py-14 sm:px-10">
        <div className="mx-auto w-full max-w-2xl">
          <p className="label text-stamp">error 404 · nothing pinned here</p>
          <h1 className="mt-4 font-display text-[4rem] uppercase leading-[0.84] tracking-[0.01em] text-paper sm:text-[7rem]">
            This slip
            <br />
            came down
          </h1>
          <p className="mt-6 max-w-lg font-body text-[1.125rem] leading-relaxed text-taupe-2">
            The page you asked for is not on the wall. Nothing was deleted because of you — it
            may never have existed, or someone took it down, which they are allowed to do.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/wall"
              className="label bg-stamp px-4 py-3 text-paper transition-colors hover:bg-stamp-dim"
            >
              back to the wall
            </Link>
            <Link
              href="/circles"
              className="label border border-taupe/50 px-4 py-3 text-taupe-2 transition-colors hover:border-paper/70 hover:text-paper"
            >
              the circles
            </Link>
            <Link
              href="/roll"
              className="label border border-taupe/50 px-4 py-3 text-taupe-2 transition-colors hover:border-paper/70 hover:text-paper"
            >
              the roll
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
