import Link from "next/link";
import { BoilingBeaker } from "@/components/layout/BoilingBeaker";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <main className={styles.page}>
      <BoilingBeaker className={styles.beaker} />
      <p>404</p><h1>Page not found</h1>
      <Link href="/">Go to Home Page <span aria-hidden="true">→</span></Link>
    </main>
  );
}
