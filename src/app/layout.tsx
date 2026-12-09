import type { Metadata } from "next";
import "./globals.css";
import { GlobalIntegrityGuard } from "@/components/layout/GlobalIntegrityGuard";

export const metadata: Metadata = {
  title: "PL Academy",
  description: "A learning platform connecting students and tutors.",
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
