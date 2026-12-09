import { PageShell } from "@/components/layout/PageShell";

export default async function Page({ params }: { params: Promise<{ trackingNo: string }> }) {
  const { trackingNo } = await params;
  return <PageShell title="Certificate lookup"><p>{trackingNo}</p></PageShell>;
}
