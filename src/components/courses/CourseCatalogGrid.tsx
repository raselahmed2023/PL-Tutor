import Link from "next/link";
import { EnrollButton } from "./EnrollButton";
import { StudyIcon } from "@/components/home/StudyIcon";

export interface CatalogCourse {
  id: string;
  code: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  language: string;
  totalHours: number;
}

export function CourseCatalogGrid({
  courses,
  enrolledCourseIds = [],
}: {
  courses: CatalogCourse[];
  enrolledCourseIds?: string[];
}) {
  if (!courses.length) {
    return (
      <p className="rounded-xl border border-white/10 bg-[#111113] p-6 text-sm text-zinc-400">
        No published courses match your filters yet.
      </p>
    );
  }

  return (
    <div className="grid gap-4">
      {courses.map((course) => {
        const enrolled = enrolledCourseIds.includes(course.id);
        return (
          <article
            key={course.id}
            className="flex flex-col gap-4 rounded-2xl border border-emerald-900/40 bg-[#111413] p-5 shadow-[0_10px_28px_rgba(0,0,0,0.28)] transition hover:-translate-y-0.5 hover:border-emerald-500/60 md:flex-row md:items-center"
          >
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <div className="hidden h-16 w-16 shrink-0 place-items-center rounded-xl border border-emerald-900/50 bg-[#17271f] text-emerald-300 sm:grid" aria-hidden="true">
                <StudyIcon name="layers" />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                  {course.category} <span className="text-zinc-500">/</span> {course.code}
                </p>
                <h3 className="mt-1 text-xl font-semibold leading-tight text-zinc-50 md:text-2xl">
                  <Link href={`/courses/${encodeURIComponent(course.slug)}`} className="hover:text-emerald-200">
                    {course.title}
                  </Link>
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{course.summary}</p>
                <p className="mt-2 text-xs text-zinc-500">
                  {course.totalHours} hours · {course.language}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 md:flex-col md:items-stretch">
              {!enrolled && enrolledCourseIds.length >= 3 ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-amber-400/50 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
                >
                  Go to Dashboard
                </Link>
              ) : (
                <EnrollButton slug={course.slug} enrolled={enrolled} compact />
              )}
              <Link
                href={`/roadmap/${encodeURIComponent(course.slug)}`}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:border-emerald-500/50 hover:text-emerald-200"
              >
                View Roadmap →
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default CourseCatalogGrid;
