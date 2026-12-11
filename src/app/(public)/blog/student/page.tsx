import { BlogFeed } from "@/components/blog/BlogFeed";

export const metadata = { title: "Student Blog | PL Academy" };
export default function Page() {
  return <BlogFeed category="student_blog" />;
}
