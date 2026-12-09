import { PageShell } from "@/components/layout/PageShell";
import Link from "next/link";
export default function Page() {
  return <PageShell title="Page not found"><Link href="/">Go home</Link></PageShell>;
}
