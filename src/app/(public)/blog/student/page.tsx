import { redirect } from "next/navigation";

export default function Page() {
  redirect("/blog?tab=student");
}
