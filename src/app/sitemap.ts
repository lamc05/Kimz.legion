import type { MetadataRoute } from "next";
import { canonicalOrigin } from "@/lib/origin";
import { getCircles, getMembers } from "@/lib/queries";

export const dynamic = "force-dynamic";

/**
 * The crawlable surface of the wall.
 *
 * Deliberately excludes /enter and the personal routes: listing a URL that
 * robots.txt disallows makes Search Console report it as blocked, which is
 * noise at best and a warning at worst. Only pages a crawler may read appear
 * here.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await canonicalOrigin();
  const now = new Date();

  const [circles, members] = await Promise.all([getCircles(null), getMembers(null, { limit: 200 })]);

  const statics: MetadataRoute.Sitemap = [
    { url: `${base}/wall`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/circles`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/roll`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
  ];

  const circlePages: MetadataRoute.Sitemap = circles.map((c) => ({
    url: `${base}/circles/${c.slug}`,
    lastModified: c.lastActivity ? new Date(c.lastActivity) : now,
    changeFrequency: "hourly" as const,
    priority: 0.8,
  }));

  const memberPages: MetadataRoute.Sitemap = members.map((m) => ({
    url: `${base}/roll/${m.handle}`,
    lastModified: new Date(m.joinedAt),
    changeFrequency: "weekly" as const,
    priority: 0.4,
  }));

  return [...statics, ...circlePages, ...memberPages];
}
