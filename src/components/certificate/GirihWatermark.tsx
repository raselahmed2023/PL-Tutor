export function GirihWatermark() {
  return (
    <svg aria-hidden="true" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="girih" width="80" height="80" patternUnits="userSpaceOnUse" fill="none"
          stroke="currentColor" strokeWidth="0.8">
          <path d="m40 0 12 11 16 1 1 16 11 12-11 12-1 16-16 1-12 11-12-11-16-1-1-16L0 40l11-12 1-16 16-1Z" />
          <path d="m40 13 8 8 11 0 0 11 8 8-8 8v11H48l-8 8-8-8H21V48l-8-8 8-8V21h11Z" />
          <path d="m0 0 21 21m38 0L80 0M0 80l21-21m38 0 21 21M0 40l21-8 19-19 19 19 21 8-21 8-19 19-19-19Z" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#girih)" />
    </svg>
  );
}
