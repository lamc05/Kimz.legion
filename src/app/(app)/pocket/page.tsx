"use client";

import Link from "next/link";
import { MemberFeed } from "@/components/MemberFeed";

export default function PocketPage() {
  return (
    <MemberFeed
      scope="saved"
      heading="Kept"
      nextPath="/pocket"
      kicker="slips you kept for yourself"
      title="My Pocket"
      blurb="Nobody can see what you keep. It is a private shelf for the stories you want to come back to at 3am — your own and other people's."
      emptyAction={
        <Link
          href="/wall"
          className="label bg-ink px-3 py-2 text-paper transition-colors hover:bg-stamp"
        >
          go and find one
        </Link>
      }
    />
  );
}
