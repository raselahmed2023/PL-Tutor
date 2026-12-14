import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import { ArticleActions, CommentComposer } from "@/components/blog/BlogForms";
import styles from "@/components/blog/editorial.module.css";
import { articleDate, blogFeeds } from "@/lib/blog";
import { getSession } from "@/server/auth-guards";
import { getBlogPost } from "@/server/blogs";

export default async function Page({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const session = await getSession();
  const post = await getBlogPost(slug).catch(() => undefined);
  if (post === undefined) return <main className={styles.page}><h1>Article temporarily unavailable</h1><p>Please try again shortly.</p></main>;
  if (!post) notFound();
  const feed = blogFeeds[post.category];
  return (
    <main className={styles.article} data-allow-copy="true">
      <Link href={feed.tabPath} className={styles.back}>← {feed.title}</Link>
      <article>
        <header className={styles.heading}>
          <h1>{post.title}</h1>
          <p>{post.author} · <time dateTime={post.created_at.toISOString()}>{articleDate.format(post.created_at)}</time></p>
          {!!post.tags.length && <ul aria-label="Tags" className={styles.tags}>{post.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>}
        </header>
        <div className={styles.prose}><Markdown skipHtml>{post.content_md}</Markdown></div>
        <ArticleActions slug={post.slug} category={post.category} canDelete={session?.user.role === "admin"} />
      </article>
      <section className={styles.comments} aria-labelledby="comments">
        <h2 id="comments">Comments ({post.comments.length})</h2>
        <ol>
          {post.comments.map((comment) => (
            <li key={comment.id}>
              <div className={styles.meta}>{comment.author} · <time dateTime={comment.created_at.toISOString()}>{articleDate.format(comment.created_at)}</time></div>
              <p>{comment.body}</p>
            </li>
          ))}
        </ol>
        {session ? <CommentComposer slug={post.slug} /> : <Link className={styles.button} href="/login">Sign in to comment</Link>}
      </section>
    </main>
  );
}
