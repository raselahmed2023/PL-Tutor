import Link from "next/link";
import { articleDate, blogFeeds, type BlogCategory } from "@/lib/blog";
import { getSession } from "@/server/auth-guards";
import { listBlogPosts } from "@/server/blogs";
import { PostComposer } from "./BlogForms";
import { Pagination } from "./Pagination";
import styles from "./editorial.module.css";

export async function BlogFeed({
  category,
  page,
}: {
  category: BlogCategory;
  page: number;
}) {
  const [session, result] = await Promise.all([getSession(), listBlogPosts(category, page).catch(() => null)]);
  const posts = result?.posts;
  const student = category === "student_blog";
  return (
    <main className={styles.page} data-allow-copy="true">
      <header className={styles.heading}>
        <h1>{blogFeeds[category].title}</h1>
        <p>
          {student
              ? "Project notes and essays from PL Academy learners."
              : "Official articles and updates from PL Academy."}
        </p>
      </header>
      {session && (student || session.user.role === "admin") && <PostComposer category={category} />}
      {posts?.length ? (
        <div className={styles.grid}>
          {posts.map((post) => (
            <Link key={post.slug} href={`/blog/${encodeURIComponent(post.slug)}`} className={styles.card}>
              <time className={styles.meta} dateTime={post.created_at.toISOString()}>{articleDate.format(post.created_at)} UTC</time>
              <h2>{post.title}</h2>
              <p>{post.excerpt}</p>
              <div className={styles.byline}><span>{post.author}</span><span aria-hidden="true">↗</span></div>
            </Link>
          ))}
        </div>
      ) : (
        <div className={styles.empty}>
          <h2>{posts ? "No articles yet" : "Articles are temporarily unavailable"}</h2>
          <p>{posts ? "Published posts will appear here." : "Please try again shortly."}</p>
        </div>
      )}
      {result && <Pagination path={blogFeeds[category].path} page={page} hasMore={result.has_more}/>}
    </main>
  );
}
