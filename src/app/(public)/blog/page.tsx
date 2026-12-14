import type { Metadata } from "next";
import { BlogFeed } from "@/components/blog/BlogFeed";

export const metadata: Metadata = { title: "Blog | PL Academy" };

export default async function Page({ searchParams }: PageProps<"/blog">) {
  const { tab } = await searchParams;
  const activeTab = typeof tab === "string" && tab.toLowerCase() === "admin" ? "admin" : "student";
  return (
    <BlogFeed
      category={activeTab === "admin" ? "admin_update" : "student_blog"}
      showTabs
    />
  );
}
