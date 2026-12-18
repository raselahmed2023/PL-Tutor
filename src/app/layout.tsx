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

const THEME_BOOT_SCRIPT =
  "(function(){try{var t=localStorage.getItem('pl-theme');var r=t==='light'||t==='dark'?t:'dark';document.documentElement.dataset.theme=r;document.documentElement.style.colorScheme=r;}catch(e){}})();";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <GlobalIntegrityGuard />
        {children}
      </body>
    </html>
  );
}
