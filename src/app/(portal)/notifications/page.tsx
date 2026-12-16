import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { certificates, courseRequests, courses, db } from "@/db";
import { requirePageAccess } from "@/server/auth-guards";
import { listActiveEnrollments } from "@/server/enrollment-service";
import { getWorkspace } from "@/server/workspace";

export const metadata = { title: "Notifications | PL Academy", robots: { index: false } };

export default async function Notifications() {
  const { user } = await requirePageAccess();
  const [active, requests, issued] = await Promise.all([
    listActiveEnrollments(user.id),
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

  return <main className="mx-auto max-w-3xl px-5 py-10">
    <h1 className="mb-3 text-3xl">Notifications</h1>
    <p className="mb-8 text-zinc-400">Latest class availability, reviews, course requests and certificates.</p>
    {notices.length ? <ul className="divide-y divide-white/10">
      {notices.map(notice => <li key={notice.id}>
        <Link className="block py-4 hover:text-emerald-200" href={notice.href}>
          <h2 className="font-semibold text-emerald-300">{notice.title}</h2>
          <p className="mt-1 line-clamp-3 wrap-anywhere text-sm">{notice.detail}</p>
        </Link>
      </li>)}
    </ul> : <p>No updates yet.</p>}
  </main>;
}
