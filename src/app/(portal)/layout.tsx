import Link from "next/link";
import type { ReactNode } from "react";
import { requirePageAccess } from "@/server/auth-guards";

export default async function Layout({ children }: { children: ReactNode }) {
  const session = await requirePageAccess();
  return (
    <div className="min-h-screen">
      <header className="border-b border-white/10 bg-[#0b0b0e]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Link href="/" className="text-lg font-semibold text-white">
            PL Academy <span className="text-[0.65rem] font-medium uppercase tracking-[0.2em] text-emerald-400">Portal</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-4 text-sm text-zinc-400" aria-label="Learner portal">
            <Link href="/dashboard" className="transition hover:text-emerald-400">Dashboard</Link>
            <Link href="/analytics" className="transition hover:text-emerald-400">Analytics</Link>
            <Link href="/notifications" className="transition hover:text-emerald-400">Notifications</Link>
            {session.user.role === "admin" && (
              <Link href="/admin" className="transition hover:text-amber-400">Admin</Link>
            )}
            <span className="max-w-full break-all text-xs text-zinc-400">{session.user.name}</span>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
