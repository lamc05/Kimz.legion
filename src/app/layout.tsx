import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Bebas_Neue, IBM_Plex_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { Toasts } from "@/components/Toasts";
import { AppBootstrap } from "@/components/AppBootstrap";
import { Tracker } from "@/components/Tracker";
import { canonicalOrigin } from "@/lib/origin";
import { websiteJsonLd } from "@/lib/seo";

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
  style: ["normal", "italic"],
});

const plex = IBM_Plex_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-plex",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const SITE_URL = await canonicalOrigin();
  return {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Kimz Legion — the wall",
    template: "%s · Kimz Legion",
  },
  description:
    "An anonymous wall for the things people only say at 3am — grief, money, relapse, caregiving, burnout. No names, no profiles, no likes. One mark that matters: I've been here.",
  keywords: [
    "anonymous",
    "peer support",
    "hardship",
    "grief",
    "sobriety",
    "caregiving",
    "burnout",
    "mental health",
    "anonymous community",
  ],
  applicationName: "Kimz Legion",
  authors: [
    { name: "Lameck Chim" },
    { name: "Annylove" },
    { name: "Restitutaa Kimath" },
  ],
  creator: "Lameck Chim",
  publisher: "Lameck Chim",
  category: "community",
  openGraph: {
    type: "website",
    siteName: "Kimz Legion",
    title: "Kimz Legion — the wall",
    description:
      "An anonymous wall for hardship. Read first — you do not have to say anything back.",
    url: SITE_URL,
    // What Google and social crawlers show as the preview card.
    images: [
      {
        url: "/images/og.jpg",
        width: 1730,
        height: 909,
        alt: "Paper slips pinned along a ruled line in a dark corridor, three of them redacted",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kimz Legion — the wall",
    description: "An anonymous wall for hardship. No names, no profiles, no likes.",
    images: ["/images/og.jpg"],
  },
  robots: { index: true, follow: true },
  // renders <meta name="google-site-verification" content="..."> — this must be
  // `verification`, not `robots.google`; the latter is not a real Metadata
  // field and would silently never render the tag
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Kimz Legion",
  },
  // prevents the vercel.app preview being indexed alongside the real domain
  ...(process.env.NEXT_PUBLIC_SITE_URL
    ? { alternates: { canonical: "/" } }
    : {}),
  };
}

export const viewport: Viewport = {
  // matches the app's dark corridor background so a launch never flashes white
  themeColor: "#14100d",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Google reads JSON-LD from a <script type="application/ld+json"> element;
  // a <meta name="ld+json"> tag is not parsed at all.
  const jsonLd = await websiteJsonLd();

  return (
    <html lang="en" className={`${bebas.variable} ${newsreader.variable} ${plex.variable}`}>
      <body className="min-h-dvh bg-corridor text-paper antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
        {children}
        <Toasts />
        <AppBootstrap />
        <Tracker />
      </body>
    </html>
  );
}
