import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AcademyEmblem } from "@/components/layout/AcademyEmblem";
import { SignInButtons } from "@/components/layout/SignInButtons";
import { getSession } from "@/server/auth-guards";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Sign in | PL Academy" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, intent } = await searchParams;
  if (intent === "syllabus" && await getSession()) redirect("/dashboard#course-request");

  return (
    <main className="grid min-h-svh place-items-center px-6 py-12">
      <div className="w-full max-w-xs">
        <header className="mb-9 flex flex-col items-center gap-4">
          <AcademyEmblem className={styles.beaker} size={76} animated />
          <h1 className="text-3xl font-semibold tracking-tight">PL Academy</h1>
        </header>
        <SignInButtons callbackFailed={Boolean(error)} />
      </div>
    </main>
  );
}
