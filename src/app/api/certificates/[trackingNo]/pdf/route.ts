import QRCode from "qrcode";
import { apiError } from "@/server/api-skeleton";
import { renderCertificatePdf } from "@/server/cert-pdf-template";
import { getCertificateVerification, normalizeTrackingNumber } from "@/server/verification";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ trackingNo: string }> }) {
  const tracking = normalizeTrackingNumber((await params).trackingNo);
  if (!tracking) return apiError(404, "CERTIFICATE_NOT_FOUND", "No certificate matches that tracking number.");

  const certificate = await getCertificateVerification(tracking).catch(() => null);
  if (!certificate) return apiError(404, "CERTIFICATE_NOT_FOUND", "No certificate matches that tracking number.");

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL
    || process.env.BETTER_AUTH_URL
    || new URL(request.url).origin;
  const verifyUrl = new URL(`/verify/${encodeURIComponent(tracking)}`, baseUrl).href;

  try {
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 240,
    });
    const pdf = await renderCertificatePdf({
      trackingNumber: certificate.trackingNumber,
      learnerName: certificate.learnerName,
      courseTitle: certificate.courseTitle,
      courseCode: certificate.courseCode,
      selectedTrack: certificate.selectedTrack,
      totalHours: certificate.totalHours,
      startDate: certificate.startDate,
      finishedDate: certificate.finishedDate,
      issuedAt: certificate.issuedAt,
      sha256Hash: certificate.sha256Hash,
      verifyUrl,
      qrDataUrl,
    });
    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="PL-Academy-${tracking}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return apiError(503, "PDF_UNAVAILABLE", "The certificate PDF could not be generated. Please try again.");
  }
}
