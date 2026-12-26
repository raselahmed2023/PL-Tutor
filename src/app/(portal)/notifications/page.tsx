import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { formatLocalDateTime } from "@/components/analytics/format";
import { certificates, courseRequests, courses, db, notifications, user as users } from "@/db";
import { privatePageMetadata } from "@/lib/site";
import { requirePageAccess } from "@/server/auth-guards";
import { safeTimeZone } from "@/server/drip-engine";
import { listEnrollments } from "@/server/enrollment-service";
import { getWorkspace } from "@/server/workspace";

export const metadata = privatePageMetadata("Notifications");

export default async function Notifications() {
  const { user } = await requirePageAccess();
  const [[learner], adminNotices, active, requests, issued] = await Promise.all([
    db.select({ timeZone: users.timezone }).from(users).where(eq(users.id, user.id)),
    db.select({
      id: notifications.id,
      title: notifications.title,
      message: notifications.message,
      createdAt: notifications.createdAt,
      courseSlug: courses.slug,
      courseTitle: courses.title,
      courseCode: courses.code,
    }).from(notifications)
      .leftJoin(courses, eq(courses.id, notifications.courseId))
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30),
    listEnrollments(user.id),
    db.select({ id: courseRequests.id, title: courseRequests.title, status: courseRequests.status, slug: courses.slug })
      .from(courseRequests).leftJoin(courses, and(eq(courses.isPublished, true),
        sql`${courses.roadmapMetadata}->>'generation_request_id' = ${courseRequests.id}`))
      .where(eq(courseRequests.userId, user.id)).orderBy(desc(courseRequests.createdAt)).limit(20),
    db.select({ code: certificates.courseCode, tracking: certificates.trackingNumber })
      .from(certificates).where(eq(certificates.userId, user.id)).orderBy(desc(certificates.issuedAt)).limit(20),
  ]);
  const workspaces = await Promise.all(active.map(row => getWorkspace(user.id, row.slug)));
  const notices: { id: string; title: string; detail: string; href: string }[] = [];
  for (const result of workspaces) {
    if (result.status !== "ok") continue;
    const { course, enrollment, modules } = result.data;
    const open = modules.flatMap(module => module.items).filter(item => item.unlocked);
    for (const item of open) {
      const href = "/courses/" + encodeURIComponent(course.slug) + "?lesson=" + encodeURIComponent(item.id);
      const review = item.submission;
      if (review && ["revision_requested", "approved"].includes(review.adminStatus)) {
        notices.push({
          id: "review-" + review.id, title: review.adminStatus === "approved" ? "Assignment approved" : "Revision required",
          detail: item.title + (review.feedback ? " · " + review.feedback : ""), href,
        });
      }
      if (item.videos.some(video => video.replacedAt && Date.parse(video.replacedAt) > Date.parse(enrollment.startedAt))) {
        notices.push({ id: "replacement-" + item.id, title: "Video replaced", detail: item.title, href });
      }
    }
    const latest = open.filter(item => item.itemType === "class" && !item.progress?.isCompleted)
      .sort((a, b) => Date.parse(b.unlockAt) - Date.parse(a.unlockAt))[0];
    if (latest) notices.push({
      id: "lesson-" + latest.id, title: "Class available", detail: course.title + " · " + latest.title,
      href: "/courses/" + encodeURIComponent(course.slug) + "?lesson=" + encodeURIComponent(latest.id),
    });
  }
  for (const row of requests) {
    notices.push({
      id: "request-" + row.id, title: row.slug ? "Course published" : "Course request " + row.status,
      detail: row.status === "approved" && !row.slug ? row.title + " · Awaiting publication" : row.title,
      href: row.slug ? "/courses/" + encodeURIComponent(row.slug) : "/dashboard?tab=request",
    });
  }
  for (const row of issued) notices.push({
    id: "credential-" + row.tracking, title: "Certificate issued", detail: row.code + " · " + row.tracking,
    href: "/verify/" + encodeURIComponent(row.tracking),
  });

  const hasAny = adminNotices.length > 0 || notices.length > 0;

  return <main className="mx-auto max-w-3xl px-5 py-10">
    <h1 className="mb-3 text-3xl">Notifications</h1>
    <p className="mb-8 text-zinc-400">Course announcements, class availability, reviews, course requests, and certificates.</p>

    {adminNotices.length > 0 && (
      <section aria-labelledby="direct-notices-heading" className="mb-8">
        <h2 id="direct-notices-heading" className="mb-3 font-mono text-xs uppercase tracking-[0.14em] text-amber-300">
          Course Announcements
        </h2>
        <ul className="grid gap-3">
          {adminNotices.map((item) => (
            <li key={item.id} className="rounded-xl border border-emerald-900/40 bg-[#111413] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-emerald-300">
                  {item.courseCode ? `${item.courseCode} · ${item.courseTitle}` : "PL Academy Notice"}
                </span>
                <time className="text-xs text-zinc-400" dateTime={item.createdAt.toISOString()}>
                  {formatLocalDateTime(item.createdAt.toISOString(), safeTimeZone(learner?.timeZone))}
                </time>
              </div>
              <h3 className="mt-1.5 text-base font-semibold text-zinc-100">{item.title}</h3>
              <p className="mt-1.5 whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed text-zinc-300">
                {item.message}
              </p>
              {item.courseSlug && (
                <Link
                  href={`/courses/${encodeURIComponent(item.courseSlug)}`}
                  className="mt-3 inline-flex text-xs font-semibold text-emerald-300 hover:text-emerald-200"
                >
                  Open course →
                </Link>
              )}
            </li>
          ))}
        </ul>
      </section>
    )}

    {notices.length > 0 && (
      <section aria-labelledby="activity-updates-heading">
        {adminNotices.length > 0 && (
          <h2 id="activity-updates-heading" className="mb-2 font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
            Activity Updates
          </h2>
        )}
        <ul className="divide-y divide-white/10">
          {notices.map(notice => <li key={notice.id}>
            <Link className="block py-4 hover:text-emerald-200" href={notice.href}>
              <h2 className="font-semibold text-emerald-300">{notice.title}</h2>
              <p className="mt-1 line-clamp-3 wrap-anywhere text-sm">{notice.detail}</p>
            </Link>
          </li>)}
        </ul>
      </section>
    )}

    {!hasAny && <p>No updates yet.</p>}
  </main>;
}
