import { PageShell } from "@/components/layout/PageShell";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PageShell title="Course roadmap"><p>{slug}</p></PageShell>;
}
