import { redirect } from "next/navigation";
import { pageNumber } from "@/lib/pagination";

export default async function Page({ searchParams }: PageProps<"/blog">) {
  const { tab, page } = await searchParams;
  const feed = tab === "admin" ? "/blog/admin" : "/blog/student";
  redirect(feed + (pageNumber(page) > 1 ? "?page=" + pageNumber(page) : ""));
}
