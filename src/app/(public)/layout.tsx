import Link from "next/link";
import type { ReactNode } from "react";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <><nav aria-label="Main" className="flex flex-wrap gap-5 border-b border-white/10 p-5">
    <Link href="/">PL Academy</Link><Link href="/news" data-allow-copy="true">Daily news</Link>
    <Link href="/blog/admin" data-allow-copy="true">Academy blog</Link>
    <Link href="/blog/student" data-allow-copy="true">Student blog</Link>
    <Link href="/verify">Verify a certificate</Link><Link href="/login">Sign in</Link>
  </nav>{children}</>;
}
