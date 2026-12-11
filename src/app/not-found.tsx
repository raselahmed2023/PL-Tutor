import Link from "next/link";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <main className={styles.page}>
      <svg className={styles.beaker} viewBox="0 0 260 255" aria-hidden="true">
        <defs><clipPath id="beaker"><path d="M101 89h58v40l42 77q9 17-10 17H69q-19 0-10-17l42-77z" /></clipPath></defs>
        <g className={styles.steam} fill="none" stroke="#789586" strokeWidth="2">
          <path d="M113 75c-10-16 13-21 4-35m25 35c10-12-7-22 1-33" />
        </g>
        <g fill="#99c6a8" fontSize="13" fontFamily="monospace" className={styles.symbols}>
          <text x="76" y="48">{"</>"}</text><text x="156" y="31">{"{ }"}</text><text x="164" y="70">0101</text>
        </g>
        <g clipPath="url(#beaker)">
          <rect x="53" y="80" width="152" height="150" fill="#101e17" />
          <path className={styles.wave} d="M20 190q27-11 54 0t54 0t54 0t54 0t54 0v50H20z" fill="#216c4b" />
          <path className={styles.ripple} d="M15 199q25-12 50 0t50 0t50 0t50 0t50 0v47H15z" fill="#10b981" opacity=".65" />
          <g className={styles.bubbles} fill="#88deb0"><circle cx="91" cy="211" r="3" /><circle cx="148" cy="198" r="2" /><circle cx="133" cy="216" r="4" /></g>
          <text x="130" y="176" textAnchor="middle" fill="#e4efdf" fontFamily="Georgia, serif" fontSize="35">PL</text>
        </g>
        <path d="M101 89h58v40l42 77q9 17-10 17H69q-19 0-10-17l42-77zM95 88h70" fill="none" stroke="#a6c8b2" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <p>404</p><h1>Page not found</h1>
      <Link href="/">Go to Home Page <span aria-hidden="true">→</span></Link>
    </main>
  );
}
