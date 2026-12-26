import { AdminControlRoom } from "@/components/admin/AdminControlRoom";
import { privatePageMetadata } from "@/lib/site";
import { requirePageAccess } from "@/server/auth-guards";

export const metadata = privatePageMetadata("Admin Control Room");

export default async function Page() {
  // The layout has the same check, but a request for only this page skips the layout.
  await requirePageAccess(true);
  return <AdminControlRoom />;
}
