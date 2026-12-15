import { and, asc, desc, eq, inArray, isNull, lte, or } from "drizzle-orm";
import { assignments, assignmentSubmissions, badges, certificates, courses, db, missions, moduleItems, modules, user } from "@/db";

export function normalizeTrackingNumber(value: string): string | null {
  const trackingNumber = value.trim().toUpperCase();
  return trackingNumber.length <= 128 && /^PLA-\d{4}-(?:[A-Z0-9]+-)+[A-Z0-9]+$/.test(trackingNumber)
    ? trackingNumber
    : null;
}

function httpUrl(value: unknown): string | null {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.username || url.password || !["https:", "http:"].includes(url.protocol)) return null;
  return url.href;
}

export async function getCertificateVerification(trackingNumber: string) {
  const [record] = await db.select({
    enrollmentId: certificates.enrollmentId,
    badgeJson: certificates.openBadgeJson,
    trackingNumber: certificates.trackingNumber,
    learnerName: user.name,
    userId: certificates.userId,
    courseId: certificates.courseId,
    courseTitle: courses.title,
    courseCode: certificates.courseCode,
    selectedTrack: certificates.selectedTrack,
    totalHours: certificates.totalHours,
    startDate: certificates.startDate,
    finishedDate: certificates.finishedDate,
    quizAvgPercent: certificates.quizAvgPercent,
    onTimeRatePercent: certificates.onTimeRatePercent,
    sha256Hash: certificates.sha256Hash,
    capstoneProofUrls: certificates.capstoneProofUrls,
    issuedAt: certificates.issuedAt,
  }).from(certificates)
    .innerJoin(user, eq(user.id, certificates.userId))
    .innerJoin(courses, eq(courses.id, certificates.courseId))
    .where(eq(certificates.trackingNumber, trackingNumber));
  if (!record) return null;

  const { userId, courseId, enrollmentId, badgeJson, capstoneProofUrls, ...certificate } = record;
  // Preserve the names printed on the issued credential after profile or course edits.
  if (badgeJson && typeof badgeJson === "object") {
    if ("name" in badgeJson && typeof badgeJson.name === "string") certificate.courseTitle = badgeJson.name;
    if ("credentialSubject" in badgeJson) {
      const subject = badgeJson.credentialSubject;
      if (subject && typeof subject === "object" && "name" in subject && typeof subject.name === "string") certificate.learnerName = subject.name;
    }
  }
  const [submitted, [badge]] = await Promise.all([
    db.select({
      assignmentId: assignments.id,
      title: moduleItems.title,
      type: assignments.type,
      submissionUrl: assignmentSubmissions.submissionUrl,
      demoUrl: assignmentSubmissions.demoUrl,
    }).from(assignmentSubmissions)
      .innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId))
      .innerJoin(moduleItems, eq(moduleItems.id, assignments.moduleItemId))
      .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
      .leftJoin(missions, eq(missions.id, modules.missionId))
      .where(and(
        eq(assignments.courseId, courseId), eq(modules.courseId, courseId),
        eq(assignmentSubmissions.userId, userId), eq(assignmentSubmissions.adminStatus, "approved"),
        enrollmentId ? eq(assignmentSubmissions.enrollmentId, enrollmentId) : isNull(assignmentSubmissions.enrollmentId),
        lte(assignmentSubmissions.createdAt, certificate.issuedAt),
        or(isNull(missions.id), inArray(missions.trackKey, ["shared", "bonus"]),
          certificate.selectedTrack ? eq(missions.trackKey, certificate.selectedTrack) : undefined),
      ))
      .orderBy(asc(modules.orderIndex), asc(moduleItems.orderIndex), desc(assignmentSubmissions.createdAt), desc(assignmentSubmissions.id)),
    db.select({ awardedAt: badges.awardedAt }).from(badges)
      .where(and(eq(badges.userId, userId), eq(badges.courseId, courseId), eq(badges.badgeType, "hands_on_experience"))).limit(1),
  ]);

  const seen = new Set<string>();
  const coursework = submitted.flatMap(({ assignmentId, title, type, submissionUrl, demoUrl }) => {
    if (seen.has(assignmentId)) return [];
    seen.add(assignmentId);
    return [{ title, type, submissionUrl: httpUrl(submissionUrl), demoUrl: httpUrl(demoUrl) }];
  });
  const proof = Array.isArray(capstoneProofUrls) ? capstoneProofUrls.map(httpUrl).filter((url) => url !== null) : [];
  return { ...certificate, handsOnBadge: badge ?? null, coursework, capstoneProofUrls: [...new Set(proof)] };
}

export async function getCertificateByTrackingNumber(trackingNumber: string) {
  const normalized = normalizeTrackingNumber(trackingNumber);
  if (!normalized) return null;
  return getCertificateVerification(normalized);
}

export type CertificateVerification = NonNullable<Awaited<ReturnType<typeof getCertificateVerification>>>;
