import Link from "next/link";
import styles from "./verify.module.css";

export default function MissingCertificate() {
  return <main className={styles.lookup}>
    <h1>Certificate not found</h1>
    <p>Check the tracking number against the one printed on the certificate.</p>
    <Link className={styles.backLink} href="/verify">Look up another number</Link>
  </main>;
}
