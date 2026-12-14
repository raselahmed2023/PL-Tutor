import type { Metadata } from "next";
import { AdminControlRoom } from "@/components/admin/AdminControlRoom";

export const metadata: Metadata = { title: "Admin Control Room · PL Academy" };

export default function Page() {
  return <AdminControlRoom />;
}
