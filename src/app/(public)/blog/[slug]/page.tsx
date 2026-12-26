import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import { ArticleActions, CommentComposer, PostComposer, Reactions, RemoveComment } from "@/components/blog/BlogForms";
import { loginLink } from "@/lib/return-to";
import styles from "@/components/blog/editorial.module.css";
import { articleDate, blogFeeds } from "@/lib/blog";
import { pageMetadata } from "@/lib/site";
import { getSession } from "@/server/auth-guards";
import { getBlogPost, getBlogSummary } from "@/server/blogs";

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = await getBlogSummary(slug).catch(() => undefined);
  if (post === undefined) return { title: "Blog | PL Academy" };
  if (!post) notFound();
  return pageMetadata(post.title, post.excerpt, "/blog/" + encodeURIComponent(slug));
}

export default async function Page({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const session = await getSession();
  const post = await getBlogPost(slug, session?.user.id).catch(() => undefined);
  if (post === undefined) return <main className={styles.page}><h1>Article temporarily unavailable</h1><p>Please try again shortly.</p></main>;
  if (!post) notFound();
  const feed = blogFeeds[post.category];
  const backHref = `/blog?tab=${post.category === "admin_update" ? "admin" : "student"}`;
  return (
    <main className={styles.article} data-allow-copy="true">
      <Link href={backHref} className={styles.back}>← {feed.title}</Link>
      <article>
        <header className={styles.heading}>
          <h1>{post.title}</h1>
          <p>{post.author} · <time dateTime={post.created_at.toISOString()}>{articleDate.format(post.created_at)} UTC</time>
            {post.updated_at > post.created_at && <> · Edited {articleDate.format(post.updated_at)} UTC</>}</p>
          {!!post.tags.length && <ul aria-label="Tags" className={styles.tags}>{post.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>}
        </header>
        <div className={styles.prose}><Markdown skipHtml components={{
          img: ({ alt }) => <span>{alt || "Article illustration"}</span>,
          a: ({ href, children }) => href && /^https?:\/\//i.test(href) ?
            <a href={href} rel="noopener noreferrer nofollow ugc">{children}</a> : <span>{children}</span>,
        }}>{post.content_md}</Markdown></div>
        <Reactions post={post} signedIn={!!session} />
        {post.isAuthor && <PostComposer key={post.updated_at.toISOString()} category={post.category}
          post={{ slug: post.slug, title: post.title, content_md: post.content_md, tags: post.tags }} />}
        <ArticleActions slug={post.slug} category={post.category} canDelete={session?.user.role === "admin"} />
      </article>
      <section className={styles.comments} aria-labelledby="comments">
        <h2 id="comments">Comments ({post.comments.length})</h2>
        {!post.comments.length && <p className={styles.meta}>No comments yet. Start the discussion.</p>}
        <ol>
          {post.comments.map((comment) => (
            <li key={comment.id}>
              <div className={styles.meta}>{comment.author} · <time dateTime={comment.created_at.toISOString()}>{articleDate.format(comment.created_at)} UTC</time></div>
              <p>{comment.body}</p>
              {session?.user.role === "admin" && <RemoveComment slug={post.slug} id={comment.id} />}
            </li>
          ))}
        </ol>
        {session ? <CommentComposer slug={post.slug} /> : <Link className={styles.button} href={loginLink(`/blog/${encodeURIComponent(post.slug)}#comments`)}>Sign in to comment</Link>}
      </section>
    </main>
  );
}
