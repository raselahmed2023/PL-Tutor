import Link from "next/link";
import { pageMetadata } from "@/lib/site";
import { listPublishedCourses } from "@/server/public-courses";

export const metadata = pageMetadata("Course roadmaps", "The lessons, projects and time commitment of every PL Academy course.", "/roadmap");
export const dynamic = "force-dynamic";

export default async function Roadmaps() {
  const courses = await listPublishedCourses();
  return <main className="mx-auto max-w-5xl px-5 py-12">
    <h1 className="text-4xl">Course roadmaps</h1>
    <p className="mb-8 mt-3 text-zinc-400">Explore the lessons, projects and time commitment before you enroll.</p>
    {courses.length === 0 && <p>No courses have been published yet.</p>}
    <ul className="grid gap-4 sm:grid-cols-2">
      {courses.map(course => <li key={course.id}>
        <Link className="block h-full rounded-xl border border-white/10 bg-[#111113] p-5 hover:border-emerald-700"
          href={`/roadmap/${encodeURIComponent(course.slug)}`}>
          <span className="text-sm text-emerald-300">{course.category} · {course.totalHours} hours of video</span>
          <h2 className="mt-2 text-xl">{course.title} ↗</h2>
          <p className="mt-2 text-sm text-zinc-400">{course.summary}</p>
        </Link>
      </li>)}
    </ul>
  </main>;
}
