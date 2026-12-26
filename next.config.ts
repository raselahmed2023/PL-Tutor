import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  // YouTube embeds need the site's origin as the referrer.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Professor Tou's voice mode uses the microphone.
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
];

/** Courses that got a new address. Old links and bookmarks still lead to the course. */
const renamedCourses = {
  "3-month-arabic-fluency-bangla": "arabic-fluency-bangla",
  "3-month-mandarin-chinese-bangla": "mandarin-chinese-bangla",
  "3-month-turkish-fluency-bangla": "turkish-fluency-bangla",
  "60-day-natural-english-fluency": "natural-english-fluency",
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: __dirname },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return Object.entries(renamedCourses).flatMap(([from, to]) => ["courses", "roadmap"].map((page) => (
      { source: `/${page}/${from}`, destination: `/${page}/${to}`, permanent: true }
    )));
  },
  outputFileTracingIncludes: {
    "/api/certificates/*/pdf": [
      "./node_modules/@fontsource-variable/noto-sans-bengali/files/noto-sans-bengali-bengali-wght-normal.woff2",
    ],
  },
};

export default nextConfig;
