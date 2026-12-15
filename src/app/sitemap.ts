import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { blogPosts, courses, db } from "@/db";
import { siteOrigin } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteOrigin();
  const [published, articles] = await Promise.all([
    db.select({ slug: courses.slug }).from(courses).where(eq(courses.isPublished, true)),
    db.select({ slug: blogPosts.slug, updated: blogPosts.updatedAt }).from(blogPosts),
  ]);
  return [
    ...["/", "/courses", "/roadmap", "/news", "/blog/admin", "/blog/student", "/verify"].map(path => ({ url: base + path })),
    ...published.flatMap(({ slug }) => ["courses", "roadmap"].map(route => ({ url: base + "/" + route + "/" + encodeURIComponent(slug) }))),
    ...articles.map(({ slug, updated }) => ({ url: base + "/blog/" + encodeURIComponent(slug), lastModified: updated })),
  ];
}
