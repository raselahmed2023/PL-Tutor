"use client";

import { useState } from "react";
import type { AdminBlogPost } from "./types";
import { formatAdminDate } from "./format";
import styles from "./admin.module.css";

interface BlogModerationTabProps {
  adminPosts: AdminBlogPost[];
  studentPosts: AdminBlogPost[];
  hasMore: boolean;
  onMore: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, ok?: boolean) => void;
}

export function BlogModerationTab({
  adminPosts,
  studentPosts,
  hasMore,
  onMore,
  onRefresh,
  onNotify,
}: BlogModerationTabProps) {
  const [deleting, setDeleting] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  async function deletePost(slug: string, title: string) {
    if (deleting) return;
    if (!window.confirm("Permanently delete this article and all its comments?")) return;
    setDeleting(slug);
    try {
      const response = await fetch(`/api/blogs/${encodeURIComponent(slug)}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        onNotify(result?.error?.message ?? "The post could not be deleted.", false);
        return;
      }
      onNotify(`Permanently deleted "${title}".`, true);
      await onRefresh();
    } catch {
      onNotify("The post could not be deleted. Please try again.", false);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section className={styles.panel} aria-label="Blog moderation queue">
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Blog Moderation Queue</h2>
          <p className={styles.panelSub}>
            Admin and Student blog feeds stay strictly separated. Permanently remove inappropriate or outdated posts.
          </p>
        </div>
        <span className={`${styles.badge} ${styles.badgeMuted}`}>
          {adminPosts.length + studentPosts.length} posts{hasMore && " shown"}
        </span>
      </div>

      <div className={styles.cardList}>
        <div className={styles.blogGroup}>
          <h3 className={styles.blogGroupTitle}>Admin Blog ({adminPosts.length})</h3>
          {adminPosts.length === 0 ? (
            <p className={styles.emptyState}>No Admin Blog posts.</p>
          ) : (
            adminPosts.map((post) => (
              <BlogPostCard
                key={post.slug}
                post={post}
                deleting={deleting === post.slug}
                onDelete={() => void deletePost(post.slug, post.title)}
              />
            ))
          )}
        </div>

        <div className={styles.blogGroup}>
          <h3 className={styles.blogGroupTitle}>Student Blog ({studentPosts.length})</h3>
          {studentPosts.length === 0 ? (
            <p className={styles.emptyState}>No Student Blog posts.</p>
          ) : (
            studentPosts.map((post) => (
              <BlogPostCard
                key={post.slug}
                post={post}
                deleting={deleting === post.slug}
                onDelete={() => void deletePost(post.slug, post.title)}
              />
            ))
          )}
        </div>
      </div>
      {hasMore && (
        <div className={styles.buttonRow} style={{ marginTop: 14 }}>
          <button
            type="button"
            className={`${styles.button} ${styles.buttonGhost}`}
            disabled={loadingMore}
            onClick={async () => {
              setLoadingMore(true);
              await onMore();
              setLoadingMore(false);
            }}
          >
            {loadingMore ? "Loading…" : "Show older posts"}
          </button>
        </div>
      )}
    </section>
  );
}

function BlogPostCard({
  post,
  deleting,
  onDelete,
}: {
  post: AdminBlogPost;
  deleting: boolean;
  onDelete: () => void;
}) {
  return (
    <article className={styles.card}>
      <div className={styles.cardHead}>
        <div>
          <h3 className={styles.cardTitle}>
            <a
              href={`/blog/${encodeURIComponent(post.slug)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.link}
            >
              {post.title}
            </a>
          </h3>
          <p className={styles.rowSub}>
            {post.author} · {formatAdminDate(post.created_at)} · {post.slug}
          </p>
        </div>
        <button
          type="button"
          className={`${styles.button} ${styles.buttonDanger}`}
          disabled={deleting}
          onClick={onDelete}
        >
          {deleting ? "Deleting…" : "Delete permanently"}
        </button>
      </div>
      <p className={styles.muted}>{post.excerpt}</p>
      {post.tags.length > 0 && (
        <div className={styles.tagRow}>
          {post.tags.map((tag) => <span key={tag} className={styles.tag}>#{tag}</span>)}
        </div>
      )}
    </article>
  );
}
