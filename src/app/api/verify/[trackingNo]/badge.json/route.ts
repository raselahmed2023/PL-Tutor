import { eq } from "drizzle-orm";
import { certificates, db } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { normalizeTrackingNumber } from "@/server/verification";

export async function GET(_request: Request, { params }: { params: Promise<{ trackingNo: string }> }) {
  const tracking = normalizeTrackingNumber((await params).trackingNo);
  const [row] = tracking ? await db.select({ badge: certificates.openBadgeJson }).from(certificates)
    .where(eq(certificates.trackingNumber, tracking)) : [];
  if (!row) return apiError(404, "CERTIFICATE_NOT_FOUND", "No certificate matches that tracking number.");
  return Response.json(row.badge, { headers: { "Content-Type": "application/ld+json" } });
}
