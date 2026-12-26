import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AcademyEmblem } from "@/components/layout/AcademyEmblem";
import { SignInButtons } from "@/components/layout/SignInButtons";
import { SubjectBackdrop } from "@/components/layout/SubjectBackdrop";
import { getSession } from "@/server/auth-guards";
import { CompleteEnrollment } from "@/components/layout/CompleteEnrollment";
import { safeReturnTo } from "@/lib/return-to";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Sign in | PL Academy" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, intent, enroll, next } = await searchParams;
  const enrollSlug = typeof enroll === "string" && /^[a-z0-9_-]{1,160}$/i.test(enroll) ? enroll : null;
  const session = await getSession();

  const callbackUrl = enrollSlug
    ? `/login?enroll=${encodeURIComponent(enrollSlug)}`
    : intent === "syllabus"
      ? "/dashboard?tab=request#course-request"
      : safeReturnTo(next);
  if (session && enrollSlug) return <CompleteEnrollment slug={enrollSlug} />;
  if (session) redirect(callbackUrl);
  const errorCallbackUrl = enrollSlug ? callbackUrl + "&error=1" :
    "/login?" + new URLSearchParams({ next: callbackUrl, error: "1" });

  return (
    <main className="relative isolate grid min-h-svh place-items-center px-6 py-12">
      <SubjectBackdrop />
      <div className="w-full max-w-xs">
        <header className="mb-9 flex flex-col items-center gap-4">
          <AcademyEmblem className={styles.beaker} size={76} animated />
          <h1 className="text-3xl font-semibold tracking-tight">PL Academy</h1>
          {enrollSlug && (
            <p className="text-center text-sm text-emerald-300">
              Sign in to enroll and continue to your course.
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
