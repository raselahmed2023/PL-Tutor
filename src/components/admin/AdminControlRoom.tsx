"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AssignmentReviewTab } from "./AssignmentReviewTab";
import { BlogModerationTab } from "./BlogModerationTab";
import { CourseAccessTab } from "./CourseAccessTab";
import { DeadLinksTab } from "./DeadLinksTab";
import { RequestsStudioTab } from "./RequestsStudioTab";
import { StudentAnalyticsTab } from "./StudentAnalyticsTab";
import { StudentsNoticesTab } from "./StudentsNoticesTab";
import type {
  AdminBlogPost,
  AdminCourse,
  AdminCourseRequest,
  AdminDeadLink,
  AdminSentNotice,
  AdminStudentAnalytics,
  AdminSubmission,
  CourseAccessGrant,
} from "./types";
import styles from "./admin.module.css";

type AdminTabKey = "requests" | "assignments" | "dead_links" | "blogs" | "students" | "students_notices" | "access";
type ListKey = "requests" | "courses" | "submissions" | "deadLinks" | "blogs" | "students" | "notices" | "access";

/** The lists each tab shows. */
const usedBy: Record<AdminTabKey, ListKey[]> = {
  requests: ["requests", "courses"],
  assignments: ["submissions"],
  dead_links: ["deadLinks"],
  blogs: ["blogs"],
  students: ["students"],
  students_notices: ["students", "notices"],
  access: ["access", "courses"],
};

async function read<T>(url: string) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(url + " answered " + response.status);
  return await response.json() as T;
}

async function readBlog(category: string, pages: number) {
  const posts: AdminBlogPost[] = [];
  let hasMore = true;
  for (let page = 1; page <= pages && hasMore; page++) {
    const feed = await read<{ posts: AdminBlogPost[]; has_more: boolean }>(`/api/blogs?category=${category}&page=${page}`);
    posts.push(...feed.posts);
    hasMore = feed.has_more;
  }
  return { posts, hasMore };
}

export function AdminControlRoom() {
  const [activeTab, setActiveTab] = useState<AdminTabKey>("requests");
  const [requests, setRequests] = useState<AdminCourseRequest[]>([]);
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [submissions, setSubmissions] = useState<AdminSubmission[]>([]);
  const [deadLinks, setDeadLinks] = useState<AdminDeadLink[]>([]);
  const [blogs, setBlogs] = useState({ admin: [] as AdminBlogPost[], student: [] as AdminBlogPost[], hasMore: false, pages: 1 });
  const [studentAnalytics, setStudentAnalytics] = useState<AdminStudentAnalytics | null>(null);
  const [adminNotices, setAdminNotices] = useState<AdminSentNotice[]>([]);
  const [access, setAccess] = useState<CourseAccessGrant[]>([]);
  const [failed, setFailed] = useState<ListKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const notify = useCallback((text: string, ok = true) => {
    setNotice({ text, ok });
  }, []);

  const load = useMemo(() => {
    /** After a failure the last list stays on the screen, and its tabs say so. */
    async function keep(list: ListKey, task: () => Promise<void>) {
      const ok = await task().then(() => true, () => false);
      setFailed(current => ok ? current.filter(entry => entry !== list) : [...new Set([...current, list])]);
    }
    return {
      requests: () => keep("requests", async () =>
        setRequests((await read<{ requests: AdminCourseRequest[] }>("/api/admin/requests")).requests)),
      courses: () => keep("courses", async () =>
        setCourses((await read<{ courses: AdminCourse[] }>("/api/admin/courses")).courses)),
      submissions: () => keep("submissions", async () =>
        setSubmissions((await read<{ submissions: AdminSubmission[] }>("/api/admin/submissions")).submissions)),
      deadLinks: () => keep("deadLinks", async () =>
        setDeadLinks((await read<{ dead_links: AdminDeadLink[] }>("/api/admin/dead-links")).dead_links)),
      blogs: (pages: number) => keep("blogs", async () => {
        const [admin, student] = await Promise.all([readBlog("admin_update", pages), readBlog("student_blog", pages)]);
        setBlogs({ admin: admin.posts, student: student.posts, hasMore: admin.hasMore || student.hasMore, pages });
      }),
      students: () => keep("students", async () =>
        setStudentAnalytics(await read<AdminStudentAnalytics>("/api/admin/students"))),
      notices: () => keep("notices", async () =>
        setAdminNotices((await read<{ notices: AdminSentNotice[] }>("/api/admin/notices")).notices)),
      access: () => keep("access", async () =>
        setAccess((await read<{ access: CourseAccessGrant[] }>("/api/admin/access")).access)),
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      load.requests(), load.courses(), load.submissions(), load.deadLinks(),
      load.blogs(1), load.students(), load.notices(), load.access(),
    ]).then(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [load]);

  const tabs: Array<{ key: AdminTabKey; label: string; count: number; panel: ReactNode }> = [
    {
      key: "requests",
      label: "Course Requests & Studio",
      count: requests.filter((request) => request.status === "pending").length,
      panel: <RequestsStudioTab requests={requests} courses={courses} onRefreshRequests={load.requests}
        onRefreshCourses={load.courses} onNotify={notify} />,
    },
    {
      key: "assignments",
      label: "Assignment Review",
      count: submissions.filter((submission) => submission.admin_status === "pending").length,
      panel: <AssignmentReviewTab submissions={submissions} onRefresh={load.submissions} onNotify={notify} />,
    },
    {
      key: "dead_links",
      label: "Dead-Link Audit",
      count: deadLinks.length,
      panel: <DeadLinksTab deadLinks={deadLinks} onRefresh={load.deadLinks} onNotify={notify} />,
    },
    {
      key: "blogs",
      label: "Blog Moderation",
      count: blogs.admin.length + blogs.student.length,
      panel: <BlogModerationTab adminPosts={blogs.admin} studentPosts={blogs.student} hasMore={blogs.hasMore}
        onMore={() => load.blogs(blogs.pages + 1)} onRefresh={() => load.blogs(blogs.pages)} onNotify={notify} />,
    },
    {
      key: "students",
      label: "Student Analytics",
      count: studentAnalytics?.metrics.active ?? 0,
      panel: <StudentAnalyticsTab data={studentAnalytics} onRefresh={load.students} />,
    },
    {
      key: "students_notices",
      label: "Students & Notices",
      count: studentAnalytics?.metrics.totalLearners ?? 0,
      panel: <StudentsNoticesTab data={studentAnalytics} notices={adminNotices} onRefreshStudents={load.students}
        onRefreshNotices={load.notices} onNotify={notify} />,
    },
    {
      key: "access",
      label: "Course Access",
      count: access.length,
      panel: <CourseAccessTab courses={courses} access={access}
        onRefresh={async () => { await Promise.all([load.access(), load.students()]); }} onNotify={notify} />,
    },
  ];
  const unavailable = usedBy[activeTab].filter(list => failed.includes(list));

  return (
    <main className={styles.page}>
      <div className={styles.topRow}>
        <div>
          <p className={styles.eyebrow}>Admin control room</p>
          <h1 className={styles.title}>Operations Console</h1>
          <p className={styles.subtitle}>
            Operational queues for curriculum requests, assignment approvals, video-link health, blog moderation,
            student retention analytics, targeted learner notices, and full access to single courses.
          </p>
        </div>
        <Link href="/dashboard" className={styles.backLink}>← Back to learner dashboard</Link>
      </div>

      {notice && (
        <div className={`${styles.notice} ${styles.stickyNotice} ${notice.ok ? styles.noticeSuccess : styles.noticeError}`}>
          <p role="status">{notice.text}</p>
          <button type="button" aria-label="Close this message" onClick={() => setNotice(null)}>✕</button>
        </div>
      )}

      <nav className={styles.tabBar} role="tablist" aria-label="Admin queues">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`${styles.tab} ${activeTab === tab.key ? styles.tabActive : ""}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
            <span className={styles.tabCount}>{tab.count}</span>
          </button>
        ))}
      </nav>

      {loading && <p className={styles.emptyState}>Loading the control room queues…</p>}
      {!loading && unavailable.length > 0 && (
        <div role="alert" className={`${styles.notice} ${styles.noticeError} ${styles.buttonRow}`}>
          <span>This list could not be loaded. It may be empty or out of date.</span>
          <button type="button" className={`${styles.button} ${styles.buttonGhost}`}
            onClick={() => { for (const list of unavailable) void (list === "blogs" ? load.blogs(blogs.pages) : load[list]()); }}>
            Try again
          </button>
        </div>
      )}
      {/* Hidden tabs stay alive, so a half-written review or notice and a running video search aren't lost. */}
      {!loading && tabs.map((tab) => (
        <div key={tab.key} role="tabpanel" aria-label={tab.label} hidden={activeTab !== tab.key} className={styles.tabPanel}>
          {tab.panel}
        </div>
      ))}
    </main>
  );
}
