"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/dashboard", "Dashboard"],
  ["/analytics", "Analytics"],
  ["/notifications", "Notifications"],
] as const;

export function PortalNavigation({ name, isAdmin }: { name: string; isAdmin: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap items-center gap-4 text-sm text-zinc-400" aria-label="Learner portal">
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
          className="transition hover:text-emerald-400 aria-[current=page]:text-emerald-300 aria-[current=page]:underline underline-offset-4">
          {label}
        </Link>
      ))}
      {isAdmin && <Link href="/admin" className="transition hover:text-amber-400">Admin</Link>}
      <span className="max-w-full break-all text-xs text-zinc-400">{name}</span>
    </nav>
  );
}
