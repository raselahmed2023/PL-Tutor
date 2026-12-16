import Link from "next/link";
import type { ReactNode } from "react";
import { requirePageAccess } from "@/server/auth-guards";
import { PortalNavigation } from "@/components/layout/PortalNavigation";

export default async function Layout({ children }: { children: ReactNode }) {
  const session = await requirePageAccess();
  return (
    <div className="min-h-screen">
      <header className="border-b border-white/10 bg-[#0b0b0e]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Link href="/" className="text-lg font-semibold text-white">
            PL Academy <span className="text-[0.65rem] font-medium uppercase tracking-[0.2em] text-emerald-400">Portal</span>
          </Link>
          <PortalNavigation name={session.user.name} isAdmin={session.user.role === "admin"} />
        </div>
      </header>
      {children}
    </div>
  );
}
