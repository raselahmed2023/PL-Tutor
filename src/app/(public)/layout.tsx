import Link from "next/link";
import type { ReactNode } from "react";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <><nav aria-label="Main" className="flex flex-wrap gap-5 border-b border-white/10 p-5">
    <Link href="/">PL Academy</Link><Link href="/news">Daily news</Link>
    <Link href="/blog/admin">Academy blog</Link><Link href="/blog/student">Student blog</Link>
    <Link href="/verify">Verify a certificate</Link><Link href="/login">Sign in</Link>
  </nav>{children}</>;
}
