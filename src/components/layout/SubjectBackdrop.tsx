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

const flask = (
  <svg viewBox="0 0 84 104" {...lines}>
    <path className={styles.liquid} d="M20 66Q31 60 42 66T64 66L76 90Q79 100 68 100H16Q5 100 8 90Z" />
    <path d="M30 4H54M33 4V38L8 90Q5 100 16 100H68Q79 100 76 90L51 38V4M20 66Q31 60 42 66T64 66" />
    <g className={styles.bubbles}>
      <circle cx="32" cy="92" r="3" /><circle cx="46" cy="94" r="2" /><circle cx="57" cy="91" r="2.6" /><circle cx="41" cy="58" r="1.8" />
    </g>
  </svg>
);
const tubes = (
  <svg viewBox="0 0 96 84" {...lines}>
    <path className={styles.liquid} d="M21 40H39V70Q39 79 30 79T21 70Z" />
    <path className={styles.liquid} d="M57 54H75V70Q75 79 66 79T57 70Z" />
    <path className={styles.guide} d="M4 28H21M39 28H57M75 28H92" />
    <path d="M17 5H43M21 5V70Q21 79 30 79T39 70V5M53 5H79M57 5V70Q57 79 66 79T75 70V5M21 40H39M57 54H75" />
    <g className={styles.bubbles}>
      <circle cx="28" cy="72" r="2.2" /><circle cx="33" cy="66" r="1.6" /><circle cx="64" cy="73" r="1.8" /><circle cx="69" cy="69" r="2.2" />
    </g>
  </svg>
);
const atom = (
  <svg viewBox="0 0 100 100" {...lines}>
    <ellipse className={styles.guide} cx="50" cy="50" rx="46" ry="17" transform="rotate(60 50 50)" />
    <ellipse className={styles.guide} cx="50" cy="50" rx="46" ry="17" transform="rotate(120 50 50)" />
    <ellipse className={styles.drawn} cx="50" cy="50" rx="46" ry="17" pathLength={1} />
    <circle cx="50" cy="50" r="4.5" />
  </svg>
);
const helix = (
  <svg viewBox="0 0 44 128" {...lines}>
    <path className={styles.guide} d="M7 8H37M11 16H33M11 32H33M7 40H37M7 48H37M11 56H33M11 72H33M7 80H37M7 88H37M11 96H33M11 112H33M7 120H37" />
    <path d="M38 4C38 24 6 24 6 44S38 64 38 84S6 104 6 124" />
    <path className={styles.drawn} pathLength={1} d="M6 4C6 24 38 24 38 44S6 64 6 84S38 104 38 124" />
  </svg>
);
const palette = (
  <svg viewBox="0 0 100 90" {...lines}>
    <path d="M50 6C22 6 5 24 5 46S23 84 44 84C53 84 54 77 51 71S52 59 62 59H80C90 59 95 53 95 44C95 22 75 6 50 6Z" />
    <path className={styles.liquid} d="M31 29A5.5 5.5 0 1 1 30.9 29M51 17A5.5 5.5 0 1 1 50.9 17M73 24A5.5 5.5 0 1 1 72.9 24M23 49A5.5 5.5 0 1 1 22.9 49" />
    <path className={styles.guide} d="M31 29A5.5 5.5 0 1 1 30.9 29M51 17A5.5 5.5 0 1 1 50.9 17M73 24A5.5 5.5 0 1 1 72.9 24M23 49A5.5 5.5 0 1 1 22.9 49" />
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

/** Every mark moves in its own time, so the marks never move together. */
function drift(index: number) {
  return {
    "--turn": `${(index % 5) * 3 - 6}deg`,
    "--rise": `${index % 2 ? 16 : -18}px`,
    "--time": `${15 + (index * 7) % 12}s`,
    "--wait": `${-(index * 5) % 19}s`,
  };
}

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
            ...drift(index),
          } as CSSProperties}
        >
          {show}
        </span>
      ))}
    </div>
  );
}

interface SideMark extends Pick<Mark, "show" | "kind" | "size" | "accent"> {
  /** Center in percent of the strip beside the page. */
  at: [x: number, y: number];
  /** Left out in a narrow strip or in a low window. */
  roomy?: "narrow" | "low";
}

const sides: SideMark[][] = [
  [
    { show: flask, size: 80, at: [50, 11] },
    { show: "2H₂ + O₂ → 2H₂O", kind: "math", size: 16, at: [50, 22], roomy: "narrow" },
    { show: "KPI", kind: "term", size: 13, at: [36, 28], accent: true, roomy: "low" },
    { show: growth, size: 98, at: [51, 39] },
    { show: "π", kind: "math", size: 44, at: [68, 51] },
    { show: "{ }", kind: "code", size: 22, at: [30, 57], accent: true, roomy: "low" },
    { show: palette, size: 86, at: [50, 68] },
    { show: "E = mc²", kind: "math", size: 22, at: [47, 79], roomy: "narrow" },
    { show: helix, size: 34, at: [60, 91] },
  ],
  [
    { show: spiral, size: 102, at: [50, 10] },
    { show: "H₂O", kind: "math", size: 24, at: [34, 21], accent: true },
    { show: atom, size: 90, at: [51, 33] },
    { show: "P&L", kind: "term", size: 13, at: [64, 46], roomy: "low" },
    { show: curve, size: 96, at: [50, 56] },
    { show: "∑", kind: "math", size: 38, at: [32, 67] },
    { show: tubes, size: 86, at: [50, 79] },
    { show: "ROI", kind: "term", size: 13, at: [66, 89], accent: true, roomy: "low" },
    { show: "</>", kind: "code", size: 18, at: [36, 95] },
  ],
];

/** The same soft drawings, with the reactions of a small lab, in the empty strips left and right of a page. They stay there while the page scrolls. */
export function SideBackdrop() {
  return (
    <div className={styles.sides} aria-hidden="true">
      {sides.map((marksOfSide, side) => (
        <div key={side} className={styles.side}>
          {marksOfSide.map(({ show, kind, size, at, accent, roomy }, index) => (
            <span
              key={index}
              className={[
                styles.mark, kind ? styles[kind] : styles.figure, accent && styles.accent,
                roomy === "narrow" && styles.notWhenNarrow, roomy === "low" && styles.notWhenLow,
              ].filter(Boolean).join(" ")}
              style={{ "--x": `${at[0]}%`, "--y": `${at[1]}%`, "--size": size, ...drift(index + side * 4) } as CSSProperties}
            >
              {show}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
