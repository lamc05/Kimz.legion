import type { MetadataRoute } from "next";
import { getCurrentUser } from "@/lib/auth";
import { canonicalOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await canonicalOrigin();
  const user = await getCurrentUser();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/wall`, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/circles`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/roll`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/enter`, changeFrequency: "weekly", priority: 0.4 },
  ];

  if (user) {
    staticRoutes.push(
      { url: `${base}/stories`, changeFrequency: "daily", priority: 0.3 },
      { url: `${base}/pocket`, changeFrequency: "daily", priority: 0.2 },
      { url: `${base}/compose`, changeFrequency: "weekly", priority: 0.2 },
      { url: `${base}/profile`, changeFrequency: "weekly", priority: 0.2 },
    );
  }

  return staticRoutes;
}
