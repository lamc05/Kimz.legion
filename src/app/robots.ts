import type { MetadataRoute } from "next";
import { canonicalOrigin } from "@/lib/origin";

/**
 * The wall is public to read and anonymous to write, so crawlers are welcome
 * on the reading surface — but nothing personal is indexable, because the
 * member pages sit behind the session.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await canonicalOrigin();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/wall", "/circles", "/roll"],
        disallow: ["/api/", "/enter", "/stories", "/pocket", "/compose", "/profile"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
