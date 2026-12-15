export const blogFeeds = {
  admin_update: { path: "/blog/admin", title: "Admin Blog" },
  student_blog: { path: "/blog/student", title: "Student Blog" },
} as const;

export type BlogCategory = keyof typeof blogFeeds;
export const articleDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function isBlogCategory(value: unknown): value is BlogCategory {
  return value === "admin_update" || value === "student_blog";
}
