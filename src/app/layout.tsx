import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Bebas_Neue, IBM_Plex_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { Toasts } from "@/components/Toasts";
import { canonicalOrigin } from "@/lib/origin";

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
  },
  twitter: {
    card: "summary_large_image",
    title: "Kimz Legion — the wall",
    description: "An anonymous wall for hardship. No names, no profiles, no likes.",
  },
  robots: { index: true, follow: true },
  icons: { icon: "/icon.svg" },
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${bebas.variable} ${newsreader.variable} ${plex.variable}`}>
      <body className="min-h-dvh bg-corridor text-paper antialiased">
        {children}
        <Toasts />
      </body>
    </html>
  );
}
