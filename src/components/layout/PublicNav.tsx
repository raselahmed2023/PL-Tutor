"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AcademyEmblem } from "./AcademyEmblem";
import { authClient } from "@/lib/auth-client";

const destinations = [
  ["Home", "/"], ["Roadmap", "/roadmap/pl-demo-101"], ["Daily News", "/news"],
  ["Blog", "/blog"], ["Verify", "/verify"],
] as const;

export function PublicNav() {
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false);

  return (
    <header className="public-header">
      <div className="public-bar">
        <Link className="academy-brand" href="/" aria-label="PL Academy home" onClick={() => setOpen(false)}>
          <AcademyEmblem animated size={30} /><span>PL Academy</span>
        </Link>
        <button className="nav-toggle" type="button" aria-controls="public-nav" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Close" : "Menu"}
        </button>
        <nav id="public-nav" aria-label="Main" className="public-nav" data-open={open}>
          {destinations.map(([label, href]) => {
            const current = pathname === href || (label === "Roadmap" && pathname.startsWith("/roadmap/")) ||
              (label === "Verify" && pathname.startsWith("/verify/")) ||
              (label === "Blog" && pathname.startsWith("/blog"));
            return <Link href={href} key={href} aria-current={current ? "page" : undefined}
              data-allow-copy={href === "/news" || href === "/blog" || href.startsWith("/blog/") || undefined}
              onClick={() => setOpen(false)}>{label}</Link>;
          })}
        </nav>
        {session ? <button type="button" className="nav-account" onClick={() => void authClient.signOut()}>Sign out</button>
          : <Link href="/login" className="nav-account">Sign in <span aria-hidden="true">↗</span></Link>}
      </div>
    </header>
  );
}
