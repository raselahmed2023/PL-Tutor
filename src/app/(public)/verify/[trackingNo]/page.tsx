import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CertificatePreview } from "@/components/certificate/CertificatePreview";
import { privatePageMetadata } from "@/lib/site";
import { trackLabel } from "@/lib/tracks";
import { getCertificateVerification, normalizeTrackingNumber } from "@/server/verification";
import styles from "../verify.module.css";

// The learner's name stays out of link previews and search results.
export const metadata = privatePageMetadata("Certificate record");

async function verificationUrl(trackingNumber: string) {
  let origin = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL;
  if (!origin) {
    const requestHeaders = await headers();
    const host = requestHeaders.get("host") || "localhost:3000";
    const scheme = requestHeaders.get("x-forwarded-proto") === "http" || /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host) ? "http" : "https";
    origin = `${scheme}://${host}`;
  }
  return new URL(`/verify/${encodeURIComponent(trackingNumber)}`, origin).href;
}

const categories = [
  ["optional_assignment", "Assignment submissions"],
  ["module_project", "Foundation and module projects"],
  ["final_capstone", "Final capstone / Capstone Proof of Work"],
] as const;

export default async function Page({ params }: { params: Promise<{ trackingNo: string }> }) {
  const tracking = normalizeTrackingNumber((await params).trackingNo);
  if (!tracking) notFound();
  const certificate = await getCertificateVerification(tracking);
  if (!certificate) notFound();
  const verifyUrl = await verificationUrl(tracking);
  const linkedIn = new URL("https://www.linkedin.com/profile/add");
  linkedIn.search = new URLSearchParams({
    startTask: "CERTIFICATION_NAME", name: certificate.courseTitle, organizationName: "PL Academy",
    issueYear: String(certificate.issuedAt.getUTCFullYear()), issueMonth: String(certificate.issuedAt.getUTCMonth() + 1),
    certUrl: verifyUrl, certId: certificate.trackingNumber,
  }).toString();

  return <main className={styles.record}>
    <Link href="/verify" className={styles.backLink}>← Certificate lookup</Link>
    <CertificatePreview certificate={certificate} verifyUrl={verifyUrl} />
    <section className={styles.results} aria-labelledby="verified-coursework">
      <h2 id="verified-coursework">Verified coursework</h2>
      <dl className={styles.metrics}>
        <div><dt>Quiz average</dt><dd>{certificate.quizAvgPercent}%</dd></div>
        <div><dt>On-time completion</dt><dd>{certificate.onTimeRatePercent}%</dd></div>
        {certificate.selectedTrack && <div><dt>Specialization</dt><dd>{trackLabel(certificate.selectedTrack)}</dd></div>}
        {certificate.handsOnBadge && <div><dt>Hands-On Experience Badge</dt><dd>Awarded</dd></div>}
      </dl>
      {categories.map(([type, label]) => {
        const work = certificate.coursework.filter((entry) => entry.type === type);
        const links = type === "final_capstone" ? certificate.capstoneProofUrls.filter(
          (url) => !work.some((entry) => entry.submissionUrl === url || entry.demoUrl === url),
        ) : [];
        return <section key={type} className={styles.work}>
          <h3>{label}</h3>
          {work.length + links.length === 0 && <p>No verified work recorded.</p>}
          <ul>
            {work.map((entry, index) => <li key={index}>
              <strong>{entry.title}</strong>
              {entry.submissionUrl && <a href={entry.submissionUrl} target="_blank" rel="noopener noreferrer">Submission</a>}
              {entry.demoUrl && <a href={entry.demoUrl} target="_blank" rel="noopener noreferrer">Live demo</a>}
            </li>)}
            {links.map((url, index) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">Capstone Proof of Work {index + 1}</a></li>)}
          </ul>
        </section>;
      })}
      <div className={styles.validation}>
        <h3>SHA-256 credential hash</h3><code>{certificate.sha256Hash}</code>
        <div>
          <a href={`/api/certificates/${encodeURIComponent(tracking)}/pdf`} target="_blank" rel="noopener noreferrer">Download certificate PDF</a>
          <a href={`/api/verify/${encodeURIComponent(tracking)}/badge.json`}>Open Badges 3.0 JSON</a>
          <a href={linkedIn.href} target="_blank" rel="noopener noreferrer">Add to LinkedIn ↗</a>
        </div>
      </div>
    </section>
  </main>;
}
