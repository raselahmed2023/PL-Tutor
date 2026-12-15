import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource-variable/noto-sans-bengali/index.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import { GlobalIntegrityGuard } from "@/components/layout/GlobalIntegrityGuard";
import { siteOrigin } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: "PL Academy",
  description: "Guided evening classes in science, business, and art at PL Academy.",
  openGraph: {
    title: "PL Academy",
    siteName: "PL Academy",
    description: "Guided evening classes in science, business, and art.",
    images: [{ url: "/images/evening-study.webp", alt: "PL Academy evening classroom" }],
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <GlobalIntegrityGuard />
        {children}
      </body>
    </html>
  );
}
