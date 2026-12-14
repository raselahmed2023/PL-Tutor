export const blogFeeds = {
  admin_update: { path: "/blog", tabPath: "/blog?tab=admin", title: "Admin Blog", tab: "admin" },
  student_blog: { path: "/blog", tabPath: "/blog?tab=student", title: "Student Blog", tab: "student" },
} as const;

export type BlogCategory = keyof typeof blogFeeds;
export const articleDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export function isBlogCategory(value: unknown): value is BlogCategory {
  return value === "admin_update" || value === "student_blog";
}
