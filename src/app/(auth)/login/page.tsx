import type { Metadata } from "next";
import { SignInButtons } from "@/components/layout/SignInButtons";
import { AcademyEmblem } from "@/components/layout/AcademyEmblem";
import { getSession } from "@/server/auth-guards";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Sign in | PL Academy" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, intent } = await searchParams;
  if (intent === "syllabus" && await getSession()) redirect("/dashboard#course-request");

  return (
    <main className="grid min-h-svh place-items-center px-6 py-12">
      <div className="w-full max-w-xs">
        <header className="mb-9 flex flex-col items-center gap-4">
          <AcademyEmblem className="h-20 w-auto text-emerald-400" />
          <h1 className="text-3xl font-semibold tracking-tight">PL Academy</h1>
        </header>
        <SignInButtons callbackFailed={Boolean(error)} />
      </div>
    </main>
  );
}
