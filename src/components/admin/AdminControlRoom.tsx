"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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

export function AdminControlRoom() {
  const [activeTab, setActiveTab] = useState<AdminTabKey>("requests");
  const [requests, setRequests] = useState<AdminCourseRequest[]>([]);
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [submissions, setSubmissions] = useState<AdminSubmission[]>([]);
  const [deadLinks, setDeadLinks] = useState<AdminDeadLink[]>([]);
  const [adminPosts, setAdminPosts] = useState<AdminBlogPost[]>([]);
  const [studentPosts, setStudentPosts] = useState<AdminBlogPost[]>([]);
  const [studentAnalytics, setStudentAnalytics] = useState<AdminStudentAnalytics | null>(null);
  const [adminNotices, setAdminNotices] = useState<AdminSentNotice[]>([]);
  const [access, setAccess] = useState<CourseAccessGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const notify = useCallback((text: string, ok = true) => {
    setNotice({ text, ok });
  }, []);

  const loadRequests = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/requests", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as { requests?: AdminCourseRequest[] };
      setRequests(data.requests ?? []);
    } catch {
      // Leave the previous snapshot in place.
    }
  }, []);

  const loadCourses = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/courses", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as { courses?: AdminCourse[] };
      setCourses(data.courses ?? []);
    } catch {
      // Leave the previous snapshot in place.
    }
  }, []);

  const loadSubmissions = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/submissions", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as { submissions?: AdminSubmission[] };
      setSubmissions(data.submissions ?? []);
    } catch {
      // Leave the previous snapshot in place.
    }
  }, []);

  const loadDeadLinks = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/dead-links", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as { dead_links?: AdminDeadLink[] };
      setDeadLinks(data.dead_links ?? []);
    } catch {
      // Leave the previous snapshot in place.
    }
  }, []);

  const loadBlogs = useCallback(async () => {
    const [adminResponse, studentResponse] = await Promise.allSettled([
      fetch("/api/blogs?category=admin_update", { cache: "no-store" }),
      fetch("/api/blogs?category=student_blog", { cache: "no-store" }),
    ]);
    if (adminResponse.status === "fulfilled" && adminResponse.value.ok) {
      const data = await adminResponse.value.json().catch(() => null) as { posts?: AdminBlogPost[] } | null;
      setAdminPosts(data?.posts ?? []);
    }
    if (studentResponse.status === "fulfilled" && studentResponse.value.ok) {
      const data = await studentResponse.value.json().catch(() => null) as { posts?: AdminBlogPost[] } | null;
      setStudentPosts(data?.posts ?? []);
    }
  }, []);

  const loadStudentAnalytics = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/students", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json().catch(() => null) as AdminStudentAnalytics | null;
      if (data) setStudentAnalytics(data);
    } catch {
      // Leave the previous snapshot in place.
    }
  }, []);

  const loadAdminNotices = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/notices", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json().catch(() => null) as { notices?: AdminSentNotice[] } | null;
      if (data?.notices) setAdminNotices(data.notices);
    } catch {
      // Leave the previous snapshot in place.
    }
  }, []);

  const loadAccess = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/access", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json() as { access?: CourseAccessGrant[] };
      setAccess(data.access ?? []);
    } catch {
      // Leave the previous snapshot in place.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.allSettled([
        loadRequests(),
        loadCourses(),
        loadSubmissions(),
        loadDeadLinks(),
        loadBlogs(),
        loadStudentAnalytics(),
        loadAdminNotices(),
        loadAccess(),
      ]);
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [loadRequests, loadCourses, loadSubmissions, loadDeadLinks, loadBlogs, loadStudentAnalytics, loadAdminNotices, loadAccess]);

  const tabs: Array<{ key: AdminTabKey; label: string; count: number }> = [
    {
      key: "requests",
      label: "Course Requests & Studio",
      count: requests.filter((request) => request.status === "pending").length,
    },
    {
      key: "assignments",
      label: "Assignment Review",
      count: submissions.filter((submission) => submission.admin_status === "pending").length,
    },
    {
      key: "dead_links",
      label: "Dead-Link Audit",
      count: deadLinks.length,
    },
    {
      key: "blogs",
      label: "Blog Moderation",
      count: adminPosts.length + studentPosts.length,
    },
    {
      key: "students",
      label: "Student Analytics",
      count: studentAnalytics?.metrics.active ?? 0,
    },
    {
      key: "students_notices",
      label: "Students & Notices",
      count: studentAnalytics?.metrics.totalLearners ?? 0,
    },
    {
      key: "access",
      label: "Course Access",
      count: access.length,
    },
  ];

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
        <p
          role="status"
          className={`${styles.notice} ${notice.ok ? styles.noticeSuccess : styles.noticeError}`}
        >
          {notice.text}
        </p>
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

      <div role="tabpanel" className={styles.tabPanel}>
        {loading && (
          <p className={styles.emptyState}>Loading the control room queues…</p>
        )}
        {!loading && activeTab === "requests" && (
          <RequestsStudioTab
            requests={requests}
            courses={courses}
            onRefreshRequests={loadRequests}
            onRefreshCourses={loadCourses}
            onNotify={notify}
          />
        )}
        {!loading && activeTab === "assignments" && (
          <AssignmentReviewTab
            submissions={submissions}
            onRefresh={loadSubmissions}
            onNotify={notify}
          />
        )}
        {!loading && activeTab === "dead_links" && (
          <DeadLinksTab
            deadLinks={deadLinks}
            onRefresh={loadDeadLinks}
            onNotify={notify}
          />
        )}
        {!loading && activeTab === "blogs" && (
          <BlogModerationTab
            adminPosts={adminPosts}
            studentPosts={studentPosts}
            onRefresh={loadBlogs}
            onNotify={notify}
          />
        )}
        {!loading && activeTab === "students" && (
          <StudentAnalyticsTab
            data={studentAnalytics}
            onRefresh={loadStudentAnalytics}
          />
        )}
        {!loading && activeTab === "students_notices" && (
          <StudentsNoticesTab
            data={studentAnalytics}
            notices={adminNotices}
            onRefreshStudents={loadStudentAnalytics}
            onRefreshNotices={loadAdminNotices}
            onNotify={notify}
          />
        )}
        {!loading && activeTab === "access" && (
          <CourseAccessTab
            courses={courses}
            access={access}
            onRefresh={async () => { await Promise.all([loadAccess(), loadStudentAnalytics()]); }}
            onNotify={notify}
          />
        )}
      </div>
    </main>
  );
}
