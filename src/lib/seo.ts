import type { Metadata } from "next";
import { canonicalOrigin } from "./origin";

/**
 * Page metadata for the public, indexable surface of the wall.
 *
 * Every page previously inherited the layout default, so Google saw the same
 * title and description for /wall, /circles and /roll — indistinguishable
 * documents. Each page now states what it actually is.
 *
 * Only pages a crawler is allowed to read get metadata here. The personal
 * routes (/stories, /pocket, /compose, /profile) are behind the session and
 * disallowed in robots.txt, so giving them rich metadata would only advertise
 * pages that cannot be crawled.
 */
export async function pageMeta(opts: {
  title: string;
  description: string;
  path: string;
  /** Show the raw path in search results rather than collapsing to home. */
  index?: boolean;
}): Promise<Metadata> {
  const base = await canonicalOrigin();
  const url = `${base}${opts.path}`;
  const index = opts.index !== false;

  return {
    title: opts.title,
    description: opts.description,
    alternates: { canonical: opts.path },
    robots: index
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "Kimz Legion",
      title: `${opts.title} · Kimz Legion`,
      description: opts.description,
      url,
      images: [
        {
          url: "/images/og.jpg",
          width: 1730,
          height: 909,
          alt: "Paper slips pinned along a ruled line in a dark corridor",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${opts.title} · Kimz Legion`,
      description: opts.description,
      images: ["/images/og.jpg"],
    },
  };
}

/**
 * JSON-LD for the site itself. Rendered once from the root layout so every
 * crawled page carries it, which is how Google builds the site name, logo and
 * search box it shows in results.
 */
export async function websiteJsonLd(): Promise<string> {
  const base = await canonicalOrigin();
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Kimz Legion",
    alternateName: "Kimz Legion — the wall",
    url: base,
    description:
      "An anonymous wall for the things people only say at 3am — grief, money, relapse, caregiving, burnout. No names, no profiles, no likes.",
    inLanguage: "en",
    potentialAction: {
      "@type": "SearchAction",
      target: `${base}/wall?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  });
}

/** JSON-LD for a single page, so results can show more than a blue link. */
export function pageJsonLd(opts: {
  name: string;
  description: string;
  path: string;
  type?: "WebPage" | "CollectionPage" | "ProfilePage";
}): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": opts.type ?? "WebPage",
    name: opts.name,
    description: opts.description,
    url: opts.path,
    isPartOf: { "@type": "WebSite", name: "Kimz Legion" },
  });
}
