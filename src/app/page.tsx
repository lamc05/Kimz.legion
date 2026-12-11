import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** The app opens onto the wall, not onto a login page. */
export default function Home() {
  redirect("/wall");
}
