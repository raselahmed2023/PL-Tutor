"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { blogFeeds, type BlogCategory } from "@/lib/blog";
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
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Please try again.");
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
