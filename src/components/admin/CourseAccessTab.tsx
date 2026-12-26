"use client";

import { useState, type FormEvent } from "react";
import type { AdminCourse, CourseAccessGrant } from "./types";
import { formatAdminDate } from "./format";
import styles from "./admin.module.css";

interface CourseAccessTabProps {
  courses: AdminCourse[];
  access: CourseAccessGrant[];
  onRefresh: () => Promise<void>;
  onNotify: (text: string, ok?: boolean) => void;
}

export function CourseAccessTab({ courses, access, onRefresh, onNotify }: CourseAccessTabProps) {
  const [courseId, setCourseId] = useState("");
  const [person, setPerson] = useState("");
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const published = courses.filter((course) => course.is_published)
    .sort((a, b) => a.title.localeCompare(b.title));

  async function giveAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: courseId, person: person.trim() }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        onNotify(result?.error?.message ?? "Full access could not be given.", false);
        return;
      }
      onNotify(result.already_granted
        ? `${result.name} already has full access to ${result.course_title}.`
        : `${result.name} now has full access to ${result.course_title}.`);
      setPerson("");
      await onRefresh();
    } catch {
      onNotify("Full access could not be given. Please try again.", false);
    } finally {
      setSaving(false);
    }
  }

  async function removeAccess(entry: CourseAccessGrant) {
    if (removing) return;
    if (!window.confirm(`Remove full access to ${entry.course_title} for ${entry.name}? They stay in the course and keep their progress.`)) return;
    setRemoving(entry.id);
    try {
      const response = await fetch(`/api/admin/access?id=${encodeURIComponent(entry.id)}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        onNotify(result?.error?.message ?? "Full access could not be removed.", false);
        return;
      }
      onNotify(`${entry.name} no longer has full access to ${entry.course_title}.`);
      await onRefresh();
    } catch {
      onNotify("Full access could not be removed. Please try again.", false);
    } finally {
      setRemoving(null);
    }
  }

  return (
    <>
      <section className={styles.panel} data-allow-copy="true" aria-label="Give full access">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Give full access to a course</h2>
            <p className={styles.panelSub}>
              Every lesson of the course opens at once: no waiting, no rest days, and no project or quiz lock. The course
              doesn&apos;t use one of the person&apos;s 3 active places. Admins can already open every course.
            </p>
          </div>
        </div>
        <form className={styles.form} onSubmit={(event) => void giveAccess(event)}>
          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span className={styles.label}>Course</span>
              <select className={styles.select} value={courseId} onChange={(event) => setCourseId(event.target.value)} required>
                <option value="" disabled>Choose a course</option>
                {published.map((course) => (
                  <option key={course.id} value={course.id}>{course.title} ({course.code})</option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span className={styles.label}>Email or student ID</span>
              <input
                type="text"
                className={styles.input}
                placeholder="name@example.com or PLA-2026-0001"
                autoComplete="off"
                maxLength={320}
                value={person}
                onChange={(event) => setPerson(event.target.value)}
                required
              />
            </label>
          </div>
          <div className={styles.buttonRow}>
            <button type="submit" className={`${styles.button} ${styles.buttonEmerald}`} disabled={saving || !courseId || !person.trim()}>
              {saving ? "Giving access…" : "Give full access"}
            </button>
            <span className={styles.muted}>The person must have signed in to PL Academy once.</span>
          </div>
        </form>
      </section>

      <section className={styles.panel} aria-label="People with full access">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>People with full access</h2>
            <p className={styles.panelSub}>
              After you remove access, the person stays in the course and keeps their progress. The normal schedule applies again.
            </p>
          </div>
        </div>
        {access.length === 0 ? (
          <p className={styles.emptyState}>Nobody has full access to a single course yet.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.studentTable}`}>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Student ID</th>
                  <th>Course</th>
                  <th>Given</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {access.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <div className={styles.courseCell}>
                        <strong>{entry.name}</strong>
                        <span className={styles.rowSub}>{entry.email}</span>
                      </div>
                    </td>
                    <td><span className={styles.monoCode}>{entry.student_code}</span></td>
                    <td>
                      <div className={styles.courseCell}>
                        <strong>{entry.course_title}</strong>
                        <span className={styles.rowSub}>{entry.course_code}</span>
                      </div>
                    </td>
                    <td>
                      {formatAdminDate(entry.granted_at)}
                      {entry.granted_by && <span className={styles.rowSub}> by {entry.granted_by}</span>}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`${styles.button} ${styles.buttonDanger}`}
                        disabled={removing !== null}
                        onClick={() => void removeAccess(entry)}
                      >
                        {removing === entry.id ? "Removing…" : "Remove"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
