"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SyllabusRequest } from "@/components/home/SyllabusRequest";
import { authClient } from "@/lib/auth-client";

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
  modulesCompleted: number;
  modulesTotal: number;
  currentStepTitle: string | null;
  currentStepId: string | null;
  nextUnlockAt: string | null;
  nextUnlockTitle: string | null;
  nextLockReason: string | null;
  certificateTrackingNo: string | null;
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
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<DashboardCourseCard | null>(null);
  const cancelDialog = useRef<HTMLDialogElement>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    const initial = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const dialog = cancelDialog.current;
    if (!cancelTarget || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [cancelTarget]);

  useEffect(() => {
    if (initialTab === "request") {
      const scroll = window.setTimeout(() => {
        document.getElementById("course-request")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
      return () => window.clearTimeout(scroll);
    }
  }, [initialTab]);

  async function logout() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  async function confirmCancel() {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const response = await fetch(`/api/courses/${encodeURIComponent(cancelTarget.slug)}/cancel`, { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setCancelError(payload?.error?.message ?? "The course could not be cancelled.");
        return;
      }
      setCancelTarget(null);
      router.refresh();
    } catch {
      setCancelError("The course could not be cancelled. Please try again.");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <main className="mx-auto w-[min(92%,1220px)] py-10 text-zinc-100">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-emerald-300">Dedicated Student Dashboard</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">Welcome, {data.user.name}</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Student ID: <span className="font-mono text-emerald-300">{data.user.studentCode}</span> · Max {data.maxActive} Active Focus Slots · Timezone {data.user.timezone}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-emerald-700/60 bg-emerald-900/25 px-3 py-1.5 text-xs font-semibold text-emerald-200">
            ◆ {data.user.gemsBalance} Gems
          </span>
          <span className="rounded-full border border-amber-700/50 bg-amber-900/20 px-3 py-1.5 text-xs font-semibold text-amber-200">
            Streak {data.user.currentStreak} days · Best {data.user.longestStreak}
          </span>
          <Link href="/analytics" className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/50">
            Analytics &amp; Gems
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-lg border border-red-900/70 bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-200 hover:border-red-500"
          >
            Logout
          </button>
        </div>
      </header>

      <section aria-labelledby="my-courses-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="my-courses-title" className="text-xl font-semibold">My Courses</h2>
            <p className="text-sm text-zinc-400">Active focus slots: {data.courses.length} / {data.maxActive}</p>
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
                <article key={course.courseId} className="rounded-2xl border border-emerald-900/40 bg-[#111317] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-emerald-300">
                        {course.category} / {course.code}
                      </p>
                      <h3 className="mt-1 text-xl font-semibold text-zinc-50">{course.title}</h3>
                      <p className="mt-1 text-xs text-zinc-400">
                        {course.completedItems}/{course.totalItems} items · {course.modulesCompleted}/{course.modulesTotal} modules · {course.totalHours}h course
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/courses/${encodeURIComponent(course.slug)}${course.currentStepId ? "?lesson=" + encodeURIComponent(course.currentStepId) : ""}`}
                        className="inline-flex rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        Continue Class →
                      </Link>
                      <button
                        type="button"
                        onClick={() => { setCancelError(null); setCancelTarget(course); }}
                        className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-zinc-300 hover:border-red-500/50 hover:text-red-200"
                      >
                        Soft Cancel
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-emerald-700 to-emerald-400" style={{ width: `${course.percent}%` }} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                    <span>{course.percent}% complete{course.currentStepTitle ? ` · Next: ${course.currentStepTitle}` : ""}</span>
                    {course.nextLockReason ? (
                      <span className="font-medium text-amber-300">{course.nextLockReason}</span>
                    ) : countdown ? (
                      <span className="font-mono text-emerald-300" suppressHydrationWarning>Next unlock in {countdown}</span>
                    ) : (
                      <span className="text-emerald-300">Next lesson available now</span>
                    )}
                  </div>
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
            <p className="mt-2 text-sm text-zinc-400">No badges yet — get all assignments approved to earn the Hands-On Experience Badge.</p>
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

      {cancelTarget && (
        <dialog ref={cancelDialog} aria-labelledby="cancel-title"
          onCancel={event => { event.preventDefault(); if (!cancelling) setCancelTarget(null); }}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-red-900/60 bg-[#111113] p-5 text-zinc-100 backdrop:bg-black/75 backdrop:backdrop-blur-sm">
            <h2 id="cancel-title" className="wrap-anywhere text-lg font-semibold">Soft cancel {cancelTarget.title}?</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              This frees one of your 3 active focus slots immediately. Warning: if you re-enroll later, your progression resets to Day 1, Module 1.
            </p>
            {cancelError && <p className="mt-3 text-sm text-red-300" role="alert">{cancelError}</p>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" disabled={cancelling} className="rounded-lg border border-white/15 px-3 py-2 text-sm" onClick={() => setCancelTarget(null)}>
                Keep course
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void confirmCancel()}
                className="rounded-lg border border-red-500/60 bg-red-500/20 px-3 py-2 text-sm font-semibold text-red-100 disabled:opacity-60"
              >
                {cancelling ? "Cancelling…" : "Confirm soft cancel"}
              </button>
            </div>
        </dialog>
      )}
    </main>
  );
}

export default DashboardClient;
