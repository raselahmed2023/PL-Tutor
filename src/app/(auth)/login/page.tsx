import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AcademyEmblem } from "@/components/layout/AcademyEmblem";
import { SignInButtons } from "@/components/layout/SignInButtons";
import { getSession } from "@/server/auth-guards";
import { enrollInCourse } from "@/server/enrollment-service";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Sign in | PL Academy" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, intent, enroll } = await searchParams;
  const enrollSlug = typeof enroll === "string" && enroll.trim() ? enroll.trim() : null;
  const session = await getSession();

  if (session) {
    if (enrollSlug) {
      const result = await enrollInCourse(session.user.id, enrollSlug).catch(() => null);
      if (!result || !["ok", "already_enrolled"].includes(result.status)) {
        return <main className="mx-auto max-w-lg p-10"><p role="alert">{result?.status === "limit_reached"
          ? "All three slots are in use. Finish or cancel a course first."
          : "Enrollment failed. Check the course and try again."}</p>
          <Link href="/dashboard" className="text-emerald-300">My courses</Link></main>;
      }
      redirect("/dashboard");
    }
    if (intent === "syllabus") redirect("/dashboard?tab=request#course-request");
  }

  const callbackUrl = enrollSlug
    ? `/login?enroll=${encodeURIComponent(enrollSlug)}`
    : intent === "syllabus"
      ? "/dashboard?tab=request#course-request"
      : "/dashboard";
  const errorCallbackUrl = enrollSlug
    ? `/login?enroll=${encodeURIComponent(enrollSlug)}&error=1`
    : "/login";

  return (
    <main className="grid min-h-svh place-items-center px-6 py-12">
      <div className="w-full max-w-xs">
        <header className="mb-9 flex flex-col items-center gap-4">
          <AcademyEmblem className={styles.beaker} size={76} animated />
          <h1 className="text-3xl font-semibold tracking-tight">PL Academy</h1>
          {enrollSlug && (
            <p className="text-center text-sm text-emerald-300">
              Sign in to enroll and continue to your dashboard.
            </p>
          )}
        </header>
        <SignInButtons
          callbackFailed={Boolean(error)}
          callbackUrl={callbackUrl}
          errorCallbackUrl={errorCallbackUrl}
        />
      </div>
    </main>
  );
}
