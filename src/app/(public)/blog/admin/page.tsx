import { BlogFeed } from "@/components/blog/BlogFeed";
import { pageNumber } from "@/lib/pagination";

export const metadata = { title: "Admin Blog | PL Academy" };

export default async function Page({ searchParams }: PageProps<"/blog/admin">) {
  const { page } = await searchParams;
  return <BlogFeed category="admin_update" page={pageNumber(page)} />;
}
