type EmblemProps = { className?: string; animated?: boolean };

export function AcademyEmblem({ className, animated }: EmblemProps) {
  return (
    <svg viewBox="0 0 80 88" aria-hidden="true" className={className} data-animated={animated || undefined}>
      <g stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path className="emblem-rays" d="M40 4v5m-20 2 3 4m34 0 3-4M13 24l5 2m44 0 5-2" />
        <path d="M27 33a13 13 0 1 1 26 0c0 5-3 8-6 12v7l17 23c2 3 0 6-4 6H20c-4 0-6-3-4-6l17-23v-7c-3-4-6-7-6-12Z" />
        <path d="M33 49h14M32 39V27h5a4 4 0 0 1 0 8h-5m12-8v12h6" />
        <path className="emblem-liquid" d="M19 75q12-8 23-3t19 0" />
      </g>
      <circle className="emblem-bubble" fill="currentColor" cx="40" cy="66" r="2" />
    </svg>
  );
}
