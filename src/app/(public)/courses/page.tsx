import type { Metadata } from "next";
import Link from "next/link";
import { CourseCatalogGrid } from "@/components/courses/CourseCatalogGrid";
import { getSession } from "@/server/auth-guards";
import { listActiveEnrollments } from "@/server/enrollment-service";
import { listPublishedCourses } from "@/server/public-courses";

export const metadata: Metadata = { title: "Courses | PL Academy" };

const disciplines = ["All", "Science", "Business", "Art"] as const;

export default async function CoursesPage({ searchParams }: PageProps<"/courses">) {
  const params = await searchParams;
  const categoryValue = typeof params.category === "string" ? params.category : "All";
  const selected = disciplines.find((value) => value === categoryValue) ?? "All";
  const query = typeof params.q === "string" ? params.q.trim() : "";

  const allCourses = await listPublishedCourses(selected === "All" ? undefined : selected).catch(() => null);
  const courses = allCourses?.filter((course) => {
    if (!query) return true;
    const haystack = `${course.title} ${course.code} ${course.summary} ${course.category} ${course.language}`.toLowerCase();
    return haystack.includes(query.toLowerCase());
  }) ?? null;

  const session = await getSession().catch(() => null);
  const enrolledCourseIds = session
    ? (await listActiveEnrollments(session.user.id).catch(() => [])).map((enrollment) => enrollment.courseId)
    : [];

  function filterHref(value: string) {
    const search = new URLSearchParams();
    if (value !== "All") search.set("category", value);
    if (query) search.set("q", query);
    const suffix = search.toString();
    return suffix ? `/courses?${suffix}` : "/courses";
  }

  return (
    <main className="mx-auto w-[min(92%,1220px)] py-12 text-zinc-100">
      <header className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-emerald-300">All published courses</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">Courses</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
          Explore every published PL Academy course across Science, Business, and Art. Filter by discipline or search by title, code, or topic.
        </p>
      </header>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Filter courses by discipline" className="flex flex-wrap gap-2">
          {disciplines.map((value) => (
            <Link
              key={value}
              href={filterHref(value)}
              aria-current={value === selected ? "page" : undefined}
              className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                value === selected
                  ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
                  : "border-white/10 text-zinc-300 hover:border-emerald-500/40"
              }`}
            >
              {value}
            </Link>
          ))}
        </nav>
        <form action="/courses" method="get" className="flex w-full max-w-md items-center gap-2">
          {selected !== "All" && <input type="hidden" name="category" value={selected} />}
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search courses, codes, topics..."
            aria-label="Search courses"
            className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#111113] px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            className="shrink-0 whitespace-nowrap rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            Search
          </button>
        </form>
      </div>

      {courses === null ? (
        <p className="rounded-xl border border-white/10 bg-[#111113] p-6 text-sm text-zinc-400" role="status">
          The catalog is temporarily unavailable. Please try again shortly.
        </p>
      ) : (
        <CourseCatalogGrid courses={courses} enrolledCourseIds={enrolledCourseIds} />
      )}
    </main>
  );
}
