import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AnalyticsDashboard } from "@/components/analytics/AnalyticsDashboard";
import { getAnalyticsDashboard } from "@/server/analytics-service";
import { getSession } from "@/server/auth-guards";

export const metadata: Metadata = { title: "Analytics · PL Academy" };

export default async function Page() {
  const session = await getSession();
  if (!session) redirect("/login");

  const data = await getAnalyticsDashboard(session.user.id).catch(() => null);
  if (!data) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-3xl font-semibold">Learning analytics</h1>
        <p className="mt-3 text-sm text-zinc-400">Analytics are temporarily unavailable. Please try again.</p>
      </main>
    );
  }
  return <AnalyticsDashboard initialData={data} />;
}
