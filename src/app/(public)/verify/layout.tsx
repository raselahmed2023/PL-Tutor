import type { ReactNode } from "react";
import styles from "./verify.module.css";

export default function Layout({ children }: { children: ReactNode }) {
  return <div data-allow-copy="true" className={`verification-layout ${styles.paper}`}>{children}</div>;
}
