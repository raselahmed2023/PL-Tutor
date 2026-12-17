import { useId } from "react";
import styles from "./emblem.module.css";

type EmblemProps = {
  className?: string;
  animated?: boolean;
  size?: number | string;
  showSymbols?: boolean;
};

export function AcademyEmblem({
  className,
  animated = true,
  size,
  showSymbols = false,
}: EmblemProps) {
  const clipId = `pl-academy-flask-${useId()}`;
  const dimension = typeof size === "number" ? `${size}px` : size;
  return (
    <svg
      viewBox="0 0 260 255"
      aria-hidden="true"
      role="presentation"
      className={className ? `${styles.emblem} ${className}` : styles.emblem}
      data-animated={animated ? "true" : "false"}
      style={dimension ? { width: dimension, height: "auto" } : undefined}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M101 89h58v40l42 77q9 17-10 17H69q-19 0-10-17l42-77z" />
        </clipPath>
      </defs>
      <g className={styles.steam} fill="none" stroke="currentColor" strokeWidth="2" strokeOpacity=".55" strokeLinecap="round">
        <path d="M113 75c-10-16 13-21 4-35m25 35c10-12-7-22 1-33" />
      </g>
      {showSymbols && (
        <g fill="#99c6a8" fontSize="13" fontFamily="monospace" className={styles.symbols}>
          <text x="76" y="48">{"</>"}</text>
          <text x="156" y="31">{"{ }"}</text>
          <text x="164" y="70">0101</text>
        </g>
      )}
      <g clipPath={`url(#${clipId})`}>
        <rect x="53" y="80" width="152" height="150" fill="#101E17" />
        <path
          className={styles.wave}
          d="M20 190q27-11 54 0t54 0t54 0t54 0t54 0v50H20z"
          fill="#10B981"
        />
        <path
          className={styles.ripple}
          d="M15 199q25-12 50 0t50 0t50 0t50 0t50 0v47H15z"
          fill="#34D399"
          opacity=".72"
        />
        <g className={styles.bubbles} fill="#A7F3D0">
          <circle cx="91" cy="211" r="2.6" />
          <circle cx="108" cy="222" r="1.6" />
          <circle cx="148" cy="198" r="2" />
          <circle cx="163" cy="214" r="1.5" />
          <circle cx="133" cy="216" r="3.2" />
        </g>
        <text x="116" y="177" textAnchor="middle" fill="#ECFDF5" fontFamily="Georgia, serif" fontSize="36" fontWeight="600">P</text>
        <text x="143" y="177" textAnchor="middle" fill="#ECFDF5" fontFamily="Georgia, serif" fontSize="36" fontWeight="600">L</text>
      </g>
      <path
        d="M101 89h58v40l42 77q9 17-10 17H69q-19 0-10-17l42-77zM95 88h70"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
