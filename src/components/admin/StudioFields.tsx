import type { InputHTMLAttributes, ReactNode } from "react";
import type { CourseReview } from "@/server/course-quality";
import type { StudioChange } from "@/lib/studio";
import styles from "./admin.module.css";

export type Lesson = CourseReview["lessons"][number];
export type SourceMode = "all" | "missing" | "single" | "retry" | "resume" | "audit";
export type Source = (mode: SourceMode, itemId?: string) => void;
export type Save = (change: StudioChange) => void;
export const button = styles.button + " " + styles.buttonGhost;
export const primary = styles.button + " " + styles.buttonEmerald;
export const lines = (form: FormData, name: string) => String(form.get(name) ?? "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
export const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export function Input({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className={styles.field}>{label}
    <input className={styles.input} required {...props} />
  </label>;
}

export function Area({ label, name, value, required }: { label: string; name: string; value?: string; required?: boolean }) {
  return <label className={styles.field}>{label}
    <textarea className={styles.textarea} name={name} defaultValue={value} required={required} />
  </label>;
}

export function Choice({ label, name, value, options, children, required }: {
  label: string; name: string; value?: string; options?: readonly string[]; children?: ReactNode; required?: boolean;
}) {
  return <label className={styles.field}>{label}
    <select name={name} defaultValue={value} className={styles.select} required={required}>
      {children}{options?.map(option => <option key={option} value={option}>{option}</option>)}
    </select>
  </label>;
}

export function Move({ id, kind, save, index, length }: {
  id: string; kind: "lesson" | "video" | "module" | "mission"; save: Save; index: number; length: number;
}) {
  if (length < 2) return null;
  return <div className={styles.buttonRow}>
    {(["up", "down"] as const).map(direction =>
      <button type="button" key={direction} className={button} disabled={direction === "up" ? index === 0 : index === length - 1}
        onClick={() => save({ action: "move", id, kind, direction })}>Move {kind} {direction}</button>)}
  </div>;
}
