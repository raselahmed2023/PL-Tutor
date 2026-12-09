import type { Metadata } from "next";
import "./globals.css";
import { GlobalCopyGuard } from "@/app/global-copy-guard";

export const metadata: Metadata = {
  title: "PL Tutor",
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
        <GlobalCopyGuard />
        {children}
      </body>
    </html>
  );
}
