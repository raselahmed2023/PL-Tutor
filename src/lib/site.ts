import type { Metadata } from "next";

export function siteOrigin() {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "http://localhost:3000");
  return new URL(configured).origin;
}

/** The preview a shared link shows. JPEG, because several chat apps can't show WebP. */
export const shareCard = {
  siteName: "PL Academy",
  type: "website" as const,
  images: [{ url: "/images/share-card.jpg", width: 1200, height: 630, alt: "A desk with an open book in the evening" }],
};

/** Title, description, main address and share card of a public page. */
export function pageMetadata(name: string, description: string, path: string): Metadata {
  const title = name + " | PL Academy";
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...shareCard, title, description, url: path },
  };
}

/** Pages that belong to one person stay out of search results and keep the general share card. */
export function privatePageMetadata(name: string): Metadata {
  return { title: name + " | PL Academy", robots: { index: false } };
}
