"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SyllabusRequest } from "@/components/home/SyllabusRequest";

export interface DashboardCourseCard {
  courseId: string;
  slug: string;
  code: string;
  title: string;
  category: string;
  totalHours: number;
  percent: number;
  completedItems: number;
  totalItems: number;
  /** Optional homework. It isn't part of the percentage. */
  homeworkHandedIn: number;
  homeworkTotal: number;
  modulesCompleted: number;
  modulesTotal: number;
  currentStepTitle: string | null;
  currentStepId: string | null;
  nextUnlockAt: string | null;
  /** Two rest days lie before the next class. */
  nextAfterRest: boolean;
  nextUnlockTitle: string | null;
  nextLockReason: string | null;
  certificateTrackingNo: string | null;
  /** Every lesson is open, and the course doesn't use a focus slot. */
  fullAccess: boolean;
  /** False while an admin has taken the course offline. */
  available: boolean;
  needsTrack: boolean;
}

export interface DashboardBadge {
  id: string;
  courseTitle: string;
  badgeType: string;
  awardedAt: string;
}

export interface DashboardCertificate {
  trackingNumber: string;
  courseTitle: string;
  courseCode: string;
  issuedAt: string;
}

export interface DashboardData {
  user: {
    name: string;
    email: string;
    studentCode: string;
    gemsBalance: number;
    currentStreak: number;
    longestStreak: number;
    timezone: string;
    isAdmin: boolean;
  };
  maxActive: number;
  courses: DashboardCourseCard[];
  completedCourses: { title: string; slug: string; id: string; published: boolean }[];
  badges: DashboardBadge[];
  certificates: DashboardCertificate[];
}

function formatCountdown(targetIso: string, now: number) {
  const diff = Math.max(0, new Date(targetIso).getTime() - now);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
  return days > 0 ? `${days}d ${clock}` : clock;
}

export function DashboardClient({
  data,
  initialTab,
}: {
  data: DashboardData;
  initialTab?: string;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const initial = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (initialTab === "request") {
      const scroll = window.setTimeout(() => {
        document.getElementById("course-request")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
      return () => window.clearTimeout(scroll);
    }
  }, [initialTab]);

  return (
    <main className="mx-auto w-[min(92%,1220px)] py-10">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-emerald-300">Dedicated Student Dashboard</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">Welcome, {data.user.name}</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Student ID: <span className="font-mono text-emerald-300">{data.user.studentCode}</span> · {data.user.isAdmin ? "Full access to every course" : `Max ${data.maxActive} Active Focus Slots`} · Timezone {data.user.timezone}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-amber-700/50 bg-amber-900/20 px-3 py-1.5 text-xs font-semibold text-amber-200">
            Streak {data.user.currentStreak} days · Best {data.user.longestStreak}
          </span>
        </div>
      </header>

      <section aria-labelledby="my-courses-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="my-courses-title" className="text-xl font-semibold">My Courses</h2>
            <p className="text-sm text-zinc-400">
              {data.user.isAdmin
                ? "You can open every course, and all lessons are unlocked."
                : `Active focus slots: ${data.courses.filter((course) => !course.fullAccess && course.available).length} / ${data.maxActive}`}
            </p>
          </div>
          <Link href="/courses" className="text-sm font-medium text-emerald-300 hover:text-emerald-200">
            Browse all courses →
          </Link>
        </div>

        {data.courses.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#111113] p-6">
            <p className="text-sm text-zinc-400">You are not enrolled in any course yet.</p>
            <Link href="/courses" className="mt-4 inline-flex rounded-lg bg-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-950">
              Explore courses
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {data.courses.map((course) => {
              const countdown =
                now !== null && course.nextUnlockAt && new Date(course.nextUnlockAt).getTime() > now
                  ? formatCountdown(course.nextUnlockAt, now)
                  : null;
              return (
                <article key={course.courseId} className="rounded-2xl border border-emerald-900/40 bg-[#111113] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-emerald-300">
                        {course.category} / {course.code}
                      </p>
                      <h3 className="mt-1 text-xl font-semibold text-zinc-50">{course.title}</h3>
                      {course.available && <p className="mt-1 text-xs text-zinc-400">
                        {course.completedItems}/{course.totalItems} steps · {course.modulesCompleted}/{course.modulesTotal} modules · {course.totalHours}h of video{course.homeworkTotal > 0 && ` · homework ${course.homeworkHandedIn}/${course.homeworkTotal} handed in`}
                      </p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {course.fullAccess && (
                        <span className="rounded-full border border-emerald-900/50 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">Full access</span>
                      )}
                      {course.available && <Link
                        href={`/courses/${encodeURIComponent(course.slug)}${course.currentStepId ? "?lesson=" + encodeURIComponent(course.currentStepId) : ""}`}
                        className="inline-flex rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        {course.needsTrack ? "Choose Your Track →" : "Continue Class →"}
                      </Link>}
                    </div>
                  </div>

                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-emerald-700 to-emerald-400" style={{ width: `${course.percent}%` }} />
                  </div>
                  {!course.available && <p className="mt-2 text-sm text-amber-300">This course is offline while the team works on it. Your progress is saved.</p>}
                  {course.available && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                    <span>{course.percent}% complete{course.currentStepTitle ? ` · Next: ${course.currentStepTitle}` : ""}</span>
                    {course.needsTrack ? (
                      <span className="font-medium text-amber-300">Choose a track in the course to open the next modules</span>
                    ) : course.nextLockReason ? (
                      <span className="font-medium text-amber-300">{course.nextLockReason}</span>
                    ) : countdown ? (
                      <span className="text-emerald-300" suppressHydrationWarning>
                        {course.nextAfterRest ? "Two rest days for practice and a break · next class in " : "Next class in "}<span className="font-mono">{countdown}</span>
                      </span>
                    ) : (
                      <span className="text-emerald-300">Next lesson available now</span>
                    )}
                  </div>}
                  {course.certificateTrackingNo && (
                    <p className="mt-3 text-xs text-emerald-300">
                      Certificate issued:{" "}
                      <Link href={`/verify/${encodeURIComponent(course.certificateTrackingNo)}`} className="underline underline-offset-4">
                        {course.certificateTrackingNo}
                      </Link>
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {data.completedCourses.length > 0 && <section className="mt-8 rounded-2xl border border-white/10 bg-[#111113] p-5">
        <h2 className="text-lg font-semibold">Completed courses</h2>
        <ul className="mt-3 grid gap-3">
          {data.completedCourses.map(course => <li key={course.id}>
            {course.published ? <Link className="text-emerald-300 underline" href={"/courses/" + encodeURIComponent(course.slug)}>{course.title}</Link> : course.title}
            <span className="ml-2 text-sm text-zinc-400">Completed</span>
          </li>)}
        </ul>
      </section>}
      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-[#111113] p-5">
          <h2 className="text-lg font-semibold">Earned Badges</h2>
          {data.badges.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-400">No badges yet. Homework is optional, but when all homework of a course is approved you earn the Hands-On Experience Badge.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {data.badges.map((badge) => (
                <li key={badge.id} className="rounded-lg border border-amber-700/40 bg-amber-950/20 px-3 py-2 text-sm text-amber-100">
                  <strong>{badge.badgeType.replaceAll("_", " ")}</strong> · {badge.courseTitle}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-2xl border border-white/10 bg-[#111113] p-5">
          <h2 className="text-lg font-semibold">Certificates</h2>
          {data.certificates.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-400">Your verified certificates and tracking numbers will appear here.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {data.certificates.map((certificate) => (
                <li key={certificate.trackingNumber} className="rounded-lg border border-emerald-700/40 bg-emerald-950/20 px-3 py-2 text-sm text-emerald-100">
                  <Link href={`/verify/${encodeURIComponent(certificate.trackingNumber)}`} className="underline underline-offset-4">
                    {certificate.courseTitle}
                  </Link>{" "}
                  · <span className="font-mono text-xs">{certificate.trackingNumber}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-8">
        <SyllabusRequest />
      </section>
    </main>
  );
}

export default DashboardClient;
