import Image from "next/image";
import QRCode from "qrcode";
import { AcademyEmblem } from "@/components/layout/AcademyEmblem";
import type { CertificateVerification } from "@/server/verification";
import { GirihWatermark } from "./GirihWatermark";
import styles from "@/app/(public)/verify/verify.module.css";

const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export async function CertificatePreview({ certificate, verifyUrl }: { certificate: CertificateVerification; verifyUrl: string }) {
  const qr = await QRCode.toDataURL(verifyUrl, { errorCorrectionLevel: "M", margin: 4, width: 160 });
  return (
    <article className={styles.face} aria-label="Certificate of completion">
      <div className={styles.watermark}><GirihWatermark /></div>
      <div className={styles.issuer}>
        <AcademyEmblem className={styles.emblem} animated={false} size={48} />
        <p className={styles.wordmark}>PL Academy <span>Professional Education</span></p>
      </div>
      <h1>Certificate of Completion</h1>
      <p className={styles.intro}>This certifies that</p>
      <p className={styles.name}>{certificate.learnerName}</p>
      <p className={styles.intro}>has successfully completed</p>
      <p className={styles.course}>{certificate.courseTitle}</p>
      <p className={styles.details}>{certificate.courseCode} · {certificate.totalHours} hours · {dateFormat.format(new Date(certificate.startDate))} – {dateFormat.format(new Date(certificate.finishedDate))}</p>
      <footer className={styles.faceFoot}>
        <div className={styles.signatures}>
          <div><i>Professor YT</i><small>Video instruction</small></div>
          <div><i>Professor Tou</i><small>Academic mentoring</small></div>
        </div>
        <div className={styles.tracking}>
          <Image unoptimized src={qr} width={68} height={68} alt="QR code linking to this verification record" />
          <span>Tracking number</span><b>{certificate.trackingNumber}</b>
        </div>
      </footer>
    </article>
  );
}
