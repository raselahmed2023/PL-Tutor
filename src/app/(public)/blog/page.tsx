import type { Metadata } from "next";
import { BlogFeed } from "@/components/blog/BlogFeed";
import { pageNumber } from "@/lib/pagination";

export const metadata: Metadata = { title: "Blog | PL Academy" };

export default async function Page({ searchParams }: PageProps<"/blog">) {
  const { tab, page } = await searchParams;
  const activeTab = tab === "admin" ? "admin" : "student";
  const category = activeTab === "admin" ? "admin_update" : "student_blog";
  return (
    <BlogFeed
      category={category}
      page={pageNumber(page)}
      paginationPath={`/blog?tab=${activeTab}`}
      showTabs
    />
  );
}
