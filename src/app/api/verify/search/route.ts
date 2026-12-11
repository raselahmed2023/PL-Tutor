import { apiError } from "@/server/api-skeleton";
import { getCertificateVerification, normalizeTrackingNumber } from "@/server/verification";

export async function GET(request: Request) {
  const tracking = normalizeTrackingNumber(new URL(request.url).searchParams.get("track") ?? "");
  if (!tracking) return apiError(400, "INVALID_TRACKING_NUMBER", "Enter a PL Academy tracking number.");
  const record = await getCertificateVerification(tracking);
  if (!record) return apiError(404, "CERTIFICATE_NOT_FOUND", "No certificate matches that tracking number.");
  return Response.json({
    tracking_number: record.trackingNumber,
    learner_name: record.learnerName,
    course_code: record.courseCode,
    course_title: record.courseTitle,
    total_hours: record.totalHours,
    selected_track: record.selectedTrack,
    start_date: record.startDate,
    finished_date: record.finishedDate,
    issued_at: record.issuedAt,
    quiz_avg_percent: record.quizAvgPercent,
    on_time_rate_percent: record.onTimeRatePercent,
    sha256_hash: record.sha256Hash,
    open_badge_url: `/api/verify/${encodeURIComponent(tracking)}/badge.json`,
    hands_on_badge: record.handsOnBadge && { awarded_at: record.handsOnBadge.awardedAt },
    coursework: record.coursework.map((entry) => ({
      title: entry.title, type: entry.type, submission_url: entry.submissionUrl, demo_url: entry.demoUrl,
    })),
    capstone_proof_urls: record.capstoneProofUrls,
  });
}
