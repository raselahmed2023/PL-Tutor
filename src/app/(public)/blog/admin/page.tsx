import { redirect } from "next/navigation";
import { pageNumber } from "@/lib/pagination";

export const metadata = { title: "Admin Blog | PL Academy" };

export default async function Page({ searchParams }: PageProps<"/blog/admin">) {
  const { page } = await searchParams;
  const index = pageNumber(page);
  redirect(index > 1 ? `/blog?tab=admin&page=${index}` : "/blog?tab=admin");
}
