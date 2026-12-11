import Link from "next/link";
import type { ReactNode } from "react";
import { AcademyEmblem } from "@/components/layout/AcademyEmblem";
import { PublicNav } from "@/components/layout/PublicNav";
import "./public.css";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="public-site">
      <PublicNav />
      {children}
      <footer className="public-footer">
        <div className="footer-columns">
          <div>
            <Link href="/" className="academy-brand"><AcademyEmblem /><span>PL Academy</span></Link>
            <p>Problem Lab · Professional Education</p>
          </div>
          <div><h2>Study</h2><Link href="/#catalog">Course catalog</Link><Link href="/roadmap/pl-demo-101">Course roadmap</Link><Link href="/#syllabus">Request a syllabus</Link></div>
          <div data-allow-copy="true"><h2>Publications</h2><Link href="/news">Daily News</Link><Link href="/blog/admin">Admin Blog</Link><Link href="/blog/student">Student Blog</Link></div>
          <div><h2>Academy</h2><Link href="/verify">Verify a certificate</Link><Link href="/login">Sign in</Link></div>
        </div>
      </footer>
    </div>
  );
}
