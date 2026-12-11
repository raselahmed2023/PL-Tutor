import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import { GlobalIntegrityGuard } from "@/components/layout/GlobalIntegrityGuard";

export const metadata: Metadata = {
  title: "PL Academy",
  description: "Guided evening classes in science, business, and art at PL Academy.",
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
