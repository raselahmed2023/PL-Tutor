import { BlogFeed } from "@/components/blog/BlogFeed";

export const metadata = { title: "Admin Blog | PL Academy" };
export default function Page() {
  return <BlogFeed category="admin_update" />;
}
