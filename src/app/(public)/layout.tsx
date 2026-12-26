import Link from "next/link";
import type { ReactNode } from "react";
import { AcademyEmblem } from "@/components/layout/AcademyEmblem";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { SideBackdrop } from "@/components/layout/SubjectBackdrop";
import "./public.css";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="public-site">
      <SideBackdrop />
      <PublicNavbar />
      {children}
      <footer className="public-footer">
        <div className="footer-columns">
          <div>
            <Link href="/" className="academy-brand"><AcademyEmblem size={30} /><span>PL Academy</span></Link>
            <p>Problem Lab · Professional Education</p>
          </div>
          <div><h2>Study</h2><Link href="/#catalog">Course catalog</Link><Link href="/roadmap">Course roadmaps</Link><Link href="/#syllabus">Request a syllabus</Link></div>
          <div data-allow-copy="true"><h2>Publications</h2><Link href="/news">Daily News</Link><Link href="/blog/admin">Admin Blog</Link><Link href="/blog/student">Student Blog</Link></div>
          <div><h2>Academy</h2><Link href="/verify">Verify a certificate</Link><Link href="/login">Sign in</Link><a href="https://github.com/raselahmed2023/PL-Tutor" target="_blank" rel="noreferrer">Source on GitHub</a></div>
        </div>
      </footer>
    </div>
  );
}
