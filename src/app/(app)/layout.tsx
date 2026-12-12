import type { ReactNode } from "react";
import { count } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser } from "@/lib/auth";
import { Sidebar } from "@/components/Sidebar";
import { Footer } from "@/components/Footer";
import { EnterToast } from "@/components/EnterToast";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  // Resolve the session on the server so the rail never paints the wrong
  // identity for a member whose browser does send cookies.
  const user = await getCurrentUser();

  await ensureSeeded();
  const [{ n }] = await db.select({ n: count(users.id) }).from(users);

  return (
    <div className="min-h-dvh bg-corridor">
      <EnterToast />
      <Sidebar members={n} sessionHandle={user?.handle ?? null} />
      <div className="lg:pl-[248px]">
        <main className="mx-auto w-full max-w-[1120px] px-4 pb-28 pt-6 sm:px-8 lg:pb-20 lg:pt-12">
          {children}
        </main>
        <Footer />
      </div>
    </div>
  );
}
