import { requirePageAccess } from "@/server/auth-guards";
import type { ReactNode } from "react";
import { TimezoneSync } from "@/components/layout/TimezoneSync";

export default async function Layout({ children }: { children: ReactNode }) {
  await requirePageAccess();
  return <><TimezoneSync />{children}</>;
}
