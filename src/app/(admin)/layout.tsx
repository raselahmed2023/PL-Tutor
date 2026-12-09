import { requirePageAccess } from "@/server/auth-guards";
import type { ReactNode } from "react";

export default async function Layout({ children }: { children: ReactNode }) {
  await requirePageAccess(true);
  return children;
}
