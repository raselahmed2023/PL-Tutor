import { BlogFeed } from "@/components/blog/BlogFeed";
import { pageNumber } from "@/lib/pagination";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({ searchParams }: PageProps<"/blog">) {
  return (await searchParams).tab === "admin"
    ? pageMetadata("Admin Blog", "Articles and updates from the PL Academy team.", "/blog?tab=admin")
    : pageMetadata("Student Blog", "Project notes and essays from PL Academy learners.", "/blog");
}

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
