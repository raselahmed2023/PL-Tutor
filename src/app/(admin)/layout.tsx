import type { ReactNode } from "react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { SideBackdrop } from "@/components/layout/SubjectBackdrop";
import { requirePageAccess } from "@/server/auth-guards";
import "../(public)/public.css";

export default async function Layout({ children }: { children: ReactNode }) {
  const { user } = await requirePageAccess(true);
  return (
    <div className="public-site min-h-screen">
      <SideBackdrop />
      <PublicNavbar user={{ name: user.name, email: user.email }} />
      {children}
    </div>
  );
}
