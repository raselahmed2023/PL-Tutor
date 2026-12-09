import type { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return <div data-allow-copy="true" className="min-h-screen bg-[#FAF9F6] text-zinc-900">{children}</div>;
}
