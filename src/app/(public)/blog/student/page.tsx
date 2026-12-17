import { redirect } from "next/navigation";
import { pageNumber } from "@/lib/pagination";

export const metadata = { title: "Student Blog | PL Academy" };

export default async function Page({ searchParams }: PageProps<"/blog/student">) {
  const { page } = await searchParams;
  const index = pageNumber(page);
  redirect(index > 1 ? `/blog?tab=student&page=${index}` : "/blog?tab=student");
}
