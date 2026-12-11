import type { BlogCategory } from "@/lib/blog";

export interface BlogSummary {
  slug: string;
  title: string;
  category: BlogCategory;
}
