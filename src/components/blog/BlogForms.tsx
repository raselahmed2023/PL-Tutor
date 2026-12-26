"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { blogFeeds, type BlogCategory } from "@/lib/blog";
import { loginLink } from "@/lib/return-to";
import styles from "./editorial.module.css";

function useBlogMutation() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(url: string, init: RequestInit, onSuccess: (response: Response) => void | Promise<void>) {
    setPending(true);
    setError("");
    try {
      const response = await fetch(url, init);
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error?.message || "The request could not be completed.");
      }
      await onSuccess(response);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Please try again.");
      return false;
    } finally {
      setPending(false);
    }
  }
  return { submit, pending, error };
}

function jsonPost(body: object): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

type EditablePost = { slug: string; title: string; content_md: string; tags: string[] };

export function PostComposer({ category, post }: { category: BlogCategory; post?: EditablePost }) {
  const router = useRouter();
  const { submit, pending, error } = useBlogMutation();
  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const tags = String(fields.get("tags") ?? "").split(",").map((tag) => tag.trim()).filter(Boolean);
    const form = event.currentTarget;
    const url = post ? "/api/blogs/" + encodeURIComponent(post.slug) : "/api/blogs";
    const body = jsonPost({ category, title: fields.get("title"), content_md: fields.get("content"), tags });
    void submit(url, { ...body, method: post ? "PATCH" : "POST" }, async (response) => {
      const { slug } = await response.json();
      form.closest("details")?.removeAttribute("open");
      if (!post) router.push(`/blog/${encodeURIComponent(slug)}`);
      router.refresh();
    });
  }
  return (
    <details className={styles.composer}>
      <summary className={styles.button}>{post ? "Edit article" : "+ Write Post"}</summary>
      <form onSubmit={publish} className={styles.form}>
        <label>Title<input name="title" defaultValue={post?.title} required maxLength={200} /></label>
        <label>Article<textarea name="content" defaultValue={post?.content_md} required rows={9} maxLength={64000} placeholder="Write your article. Markdown is supported." /></label>
        <label>Tags <span>(optional, comma-separated)</span><input name="tags" defaultValue={post?.tags.join(", ")} /></label>
        {error && <p role="alert">{error}</p>}
        <button className={styles.primary} disabled={pending}>{pending ? "Saving…" : post ? "Save changes" : "Publish article"}</button>
      </form>
    </details>
  );
}

export function RemoveComment({ slug, id }: { slug: string; id: string }) {
  const router = useRouter();
  const { submit, pending, error } = useBlogMutation();
  function remove() {
    if (!window.confirm("Permanently delete this comment?")) return;
    void submit(`/api/blogs/${encodeURIComponent(slug)}/comments?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }, () => router.refresh());
  }
  return <>
    <button onClick={remove} className={styles.delete} disabled={pending}>Delete comment</button>
    {error && <p role="alert">{error}</p>}
  </>;
}

export function CommentComposer({ slug }: { slug: string }) {
  const router = useRouter();
  const { submit, pending, error } = useBlogMutation();
  function comment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    void submit(`/api/blogs/${encodeURIComponent(slug)}/comments`, jsonPost({ body: new FormData(form).get("body") }), () => {
      form.reset();
      router.refresh();
    });
  }
  return (
    <form onSubmit={comment} className={styles.form}>
      <label>Add a comment<textarea name="body" required maxLength={4000} rows={3} /></label>
      {error && <p role="alert">{error}</p>}
      <button className={styles.primary} disabled={pending}>{pending ? "Posting…" : "Post comment"}</button>
    </form>
  );
}

type Reactable = { slug: string; title: string; liked: boolean; like_count: number; comment_count: number };

/** Like button and comment count, shared by the feed cards and the article page. */
export function Reactions({ post, signedIn }: { post: Reactable; signedIn: boolean }) {
  const router = useRouter();
  const { submit, pending, error } = useBlogMutation();
  const [like, setLike] = useState({ liked: post.liked, like_count: post.like_count });
  const path = `/blog/${encodeURIComponent(post.slug)}`;

  async function toggle() {
    const before = like;
    setLike({ liked: !before.liked, like_count: before.like_count + (before.liked ? -1 : 1) });
    const saved = await submit(`/api/blogs/${encodeURIComponent(post.slug)}/like`,
      before.liked ? { method: "DELETE" } : jsonPost({}), async (response) => {
        setLike(await response.json());
        router.refresh();
      });
    if (!saved) setLike(before);
  }

  const likes = <><ReactionIcon name="heart" filled={like.liked} />{like.like_count}</>;
  const likeLabel = `Like ${post.title} · ${like.like_count} ${like.like_count === 1 ? "like" : "likes"}`;
  return (
    <div className={styles.reactions}>
      {signedIn ? (
        <button type="button" className={styles.reaction} aria-pressed={like.liked} aria-label={likeLabel}
          disabled={pending} onClick={() => void toggle()}>{likes}</button>
      ) : (
        <Link className={styles.reaction} href={loginLink(path)} aria-label={`${likeLabel} · Sign in to like`}>{likes}</Link>
      )}
      <Link className={styles.reaction} href={`${path}#comments`}
        aria-label={`${post.comment_count} ${post.comment_count === 1 ? "comment" : "comments"} on ${post.title}`}>
        <ReactionIcon name="comment" />{post.comment_count}
      </Link>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function ReactionIcon({ name, filled = false }: { name: "heart" | "comment"; filled?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill={filled ? "currentColor" : "none"}
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {name === "heart"
        ? <path d="M12 20.5C5.5 16 3 12.6 3 9.2A4.7 4.7 0 0 1 7.7 4.5c1.8 0 3.4 1 4.3 2.6.9-1.6 2.5-2.6 4.3-2.6A4.7 4.7 0 0 1 21 9.2c0 3.4-2.5 6.8-9 11.3Z" />
        : <path d="M4 5h16v11H11l-5 4v-4H4Z" />}
    </svg>
  );
}

export function ArticleActions({ slug, category, canDelete }: { slug: string; category: BlogCategory; canDelete: boolean }) {
  const router = useRouter();
  const { submit, pending, error } = useBlogMutation();
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  async function copyLink() {
    const url = new URL(`/blog/${encodeURIComponent(slug)}`, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setShareUrl(url);
    }
  }
  function remove() {
    if (!window.confirm("Permanently delete this article and all its comments?")) return;
    void submit(`/api/blogs/${encodeURIComponent(slug)}`, { method: "DELETE" }, () => {
      router.replace(blogFeeds[category].path);
      router.refresh();
    });
  }
  return (
    <div className={styles.actions}>
      <button type="button" className={styles.button} onClick={copyLink}>{copied ? "Link copied" : "Copy share link"}</button>
      {shareUrl && <input aria-label="Share link" value={shareUrl} readOnly onFocus={(event) => event.target.select()} />}
      {canDelete && <button type="button" className={styles.delete} disabled={pending} onClick={remove}>Delete article</button>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
