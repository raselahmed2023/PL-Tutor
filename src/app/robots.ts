import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/dashboard", "/analytics", "/notifications", "/login", "/verify/"] },
    sitemap: siteOrigin() + "/sitemap.xml",
  };
}
