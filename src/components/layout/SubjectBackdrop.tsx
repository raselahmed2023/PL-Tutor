import type { CSSProperties, ReactNode } from "react";
import styles from "./subject-backdrop.module.css";

const lines = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

// Thin drawings of what the courses teach, about 100 units wide. The "drawn" line draws itself over its guide.
const spiral = (
  <svg viewBox="-3 -3 95 61" {...lines}>
    <path className={styles.guide} d="M0 0H89V55H0ZM55 0V55M55 34H89M68 34V55M55 42H68M63 34V42" />
    <path className={styles.drawn} pathLength={1}
      d="M0 55A55 55 0 0 1 55 0A34 34 0 0 1 89 34A21 21 0 0 1 68 55A13 13 0 0 1 55 42A8 8 0 0 1 63 34A5 5 0 0 1 68 39A3 3 0 0 1 65 42" />
  </svg>
);
const wave = (
  <svg viewBox="0 0 100 50" {...lines}>
    <path className={styles.guide} d="M2 25H98M10 3V47" />
    <path className={styles.drawn} pathLength={1} d="M10 25Q30 -9 50 25T90 25" />
  </svg>
);
const growth = (
  <svg viewBox="0 0 100 70" {...lines}>
    <path className={styles.guide} d="M2 66H98M10 66V48H22V66M32 66V40H44V66M54 66V44H66V66M76 66V28H88V66" />
    <path className={styles.drawn} pathLength={1} d="M6 38L38 24L60 30L92 6L81 5L92 6L91 17" />
  </svg>
);
const star = (
  <svg viewBox="0 0 100 100" {...lines}>
    <path className={styles.guide} d="M50 6A44 44 0 1 1 49.9 6M6 50H94M50 6V94" />
    <path className={styles.drawn} pathLength={1} d="M18.9 18.9H81.1V81.1H18.9ZM50 6L94 50L50 94L6 50Z" />
  </svg>
);
const curve = (
  <svg viewBox="0 0 100 64" {...lines}>
    <path className={styles.guide} d="M10 54L27 9M90 54L73 9M7 51H13V57H7ZM87 51H93V57H87ZM27 6A3 3 0 1 1 26.9 6M73 6A3 3 0 1 1 72.9 6" />
    <path className={styles.drawn} pathLength={1} d="M10 54C27 9 73 9 90 54" />
  </svg>
);

interface Mark {
  show: ReactNode;
  kind?: "math" | "code" | "term";
  size: number;
  /** Center in percent of the page. The middle belongs to the page itself. */
  at: [x: number, y: number];
  /** Place and size on a phone, where only the top and the bottom are free. Without it the mark is left out there. */
  phone?: [x: number, y: number, size: number];
  accent?: boolean;
  /** Left out where it would crowd the page: on a tablet or in a low window. */
  roomy?: "tablet" | "low" | "both";
}

const marks: Mark[] = [
  { show: spiral, size: 210, at: [13, 24], phone: [78, 11, 112] },
  { show: "{ }", kind: "code", size: 34, at: [29, 11], phone: [13, 6, 24], accent: true },
  { show: "01 10", kind: "code", size: 15, at: [5, 46], roomy: "low" },
  { show: "3.14159", kind: "math", size: 27, at: [21, 47], phone: [31, 13, 19] },
  { show: "∑", kind: "math", size: 60, at: [8, 64], phone: [11, 19, 34] },
  { show: wave, size: 190, at: [23, 77], phone: [76, 91, 112] },
  { show: "</>", kind: "code", size: 22, at: [8, 91], phone: [91, 79, 17], roomy: "low" },
  { show: "ROI", kind: "term", size: 15, at: [34, 92], phone: [47, 95, 12], accent: true },
  { show: "√2", kind: "math", size: 32, at: [31, 58], roomy: "both" },
  { show: "Δ", kind: "math", size: 28, at: [44, 9], phone: [47, 5, 20] },
  { show: "90%", kind: "math", size: 25, at: [57, 93], roomy: "low" },
  { show: "π", kind: "math", size: 62, at: [70, 13], phone: [53, 21, 32], roomy: "low" },
  { show: growth, size: 190, at: [87, 21], phone: [21, 89, 100] },
  { show: "KPI", kind: "term", size: 15, at: [74, 38], roomy: "low" },
  { show: "1.618", kind: "math", size: 27, at: [94, 46], phone: [49, 82, 18], accent: true, roomy: "low" },
  { show: curve, size: 150, at: [77, 57], roomy: "both" },
  { show: "=>", kind: "code", size: 26, at: [69, 79], phone: [10, 77, 19], roomy: "low" },
  { show: star, size: 196, at: [89, 75] },
  { show: "∞", kind: "math", size: 40, at: [76, 93], roomy: "low" },
];

/** Numbers, code, math, business and art, floating softly behind a page that is otherwise empty. */
export function SubjectBackdrop() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      {marks.map(({ show, kind, size, at, phone, accent, roomy }, index) => (
        <span
          key={index}
          className={[
            styles.mark, kind ? styles[kind] : styles.figure, accent && styles.accent, !phone && styles.notOnPhone,
            (roomy === "tablet" || roomy === "both") && styles.notOnTablet, (roomy === "low" || roomy === "both") && styles.notWhenLow,
          ].filter(Boolean).join(" ")}
          style={{
            "--x": `${at[0]}%`, "--y": `${at[1]}%`, "--size": size,
            ...(phone && { "--phone-x": `${phone[0]}%`, "--phone-y": `${phone[1]}%`, "--phone-size": phone[2] }),
            "--turn": `${(index % 5) * 3 - 6}deg`,
            "--rise": `${index % 2 ? 16 : -18}px`,
            "--time": `${15 + (index * 7) % 12}s`,
            "--wait": `${-(index * 5) % 19}s`,
          } as CSSProperties}
        >
          {show}
        </span>
      ))}
    </div>
  );
}
