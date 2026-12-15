import Link from "next/link";
import styles from "./editorial.module.css";

export function Pagination({ path, page, hasMore }: { path: string; page: number; hasMore: boolean }) {
  if (page <= 1 && !hasMore) return null;
  const link = (number: number) => path + (number === 1 ? "" : (path.includes("?") ? "&" : "?") + "page=" + number);
  return <nav className="mt-8 flex flex-wrap items-center justify-center gap-4" aria-label="Page navigation">
    {page > 1 && <Link href={link(page - 1)} className={styles.button} rel="prev">← Previous</Link>}
    <span aria-current="page">Page {page}</span>
    {hasMore && <Link href={link(page + 1)} className={styles.button} rel="next">Next →</Link>}
  </nav>;
}
