import { BlogFeed } from "@/components/blog/BlogFeed";
import { pageNumber } from "@/lib/pagination";

export const metadata = { title: "Student Blog | PL Academy" };

export default async function Page({ searchParams }: PageProps<"/blog/student">) {
  const { page } = await searchParams;
  return <BlogFeed category="student_blog" page={pageNumber(page)} />;
}
