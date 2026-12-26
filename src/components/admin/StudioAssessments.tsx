"use client";

import { useEffect, useState } from "react";
import { keepBlanksInArabic } from "@/lib/arabic-text";
import { difficulties, draftBankSchema, skills, type EditorialQuestion } from "@/lib/assessment-quality";
import { Area, button, Input, primary, type Lesson, type Save } from "./StudioFields";
import styles from "./admin.module.css";

type Question = Partial<EditorialQuestion> & { draft?: boolean };
type Criterion = { criterion: string; points: number };

function initialQuestions(bank: unknown): Question[] {
  return Array.isArray(bank) ? bank.filter(q => q && typeof q === "object") : [];
}

export function QuizEditor({ lesson, save, onUnsaved }: { lesson: Lesson; save: Save; onUnsaved: (unsaved: boolean) => void }) {
  const [questions, setQuestions] = useState(() => initialQuestions(lesson.bank));
  const unsaved = JSON.stringify(questions) !== JSON.stringify(initialQuestions(lesson.bank));
  useEffect(() => {
    onUnsaved(unsaved);
    return () => onUnsaved(false);
  }, [unsaved, onUnsaved]);
  const [preview, setPreview] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const parsed = draftBankSchema.safeParse(questions);
  function update(next: Question[]) {
    setQuestions(next);
    setReviewed(false);
  }
  function change(index: number, patch: Question) {
    update(questions.map((item, i) => i === index ? { ...item, ...patch } : item));
  }

  return <div className={styles.form}>
    <div className={styles.buttonRow}>
      <strong>{questions.length} / 20 questions · 20 minutes · 90% to pass{unsaved && " · Not saved yet"}</strong>
      <button type="button" className={button} onClick={() => setPreview(!preview)}>{preview ? "Edit questions" : "Preview quiz"}</button>
    </div>
    {questions.map((q, i) => {
      const options = Array.isArray(q.options) ? q.options : ["", "", "", ""];
      return preview ? <article className={styles.card} key={i}>
        <strong>{i + 1}. {keepBlanksInArabic(q.prompt ?? "")}</strong>
        <ol className="list-inside list-[upper-alpha]">{options.map((o, k) => <li key={k}>{o}</li>)}</ol>
        <details><summary>Check answer</summary><p>{options[q.correctIndex ?? -1]}</p><p>{q.explanation}</p></details>
      </article> : <details className={styles.card} key={i}>
        <summary>{i + 1}. {keepBlanksInArabic(q.prompt || "New question")}</summary>
        <div className={styles.form}>
          <label className={styles.field}>Prompt
            <textarea className={styles.textarea} value={q.prompt ?? ""} onChange={e => change(i, { prompt: e.target.value })} />
          </label>
          {options.map((option, j) => <div key={j} className={styles.answer}>
            <input type="radio" aria-label={"Mark answer " + (j + 1) + " correct"} checked={q.correctIndex === j}
              onChange={() => change(i, { correctIndex: j })} />
            <input className={styles.input} aria-label={"Answer " + (j + 1)} value={option}
              onChange={e => change(i, { options: options.map((o, k) => j === k ? e.target.value : o) })} />
            {options.length > 3 && <button type="button" className={button} onClick={() => change(i, {
              options: options.filter((_, k) => k !== j),
              correctIndex: q.correctIndex === j ? undefined : (q.correctIndex ?? -1) > j ? q.correctIndex! - 1 : q.correctIndex,
            })}>Remove option</button>}
          </div>)}
          {options.length < 8 && <button type="button" className={button} onClick={() => change(i, { options: [...options, ""] })}>Add option</button>}
          <label className={styles.field}>Explanation
            <textarea className={styles.textarea} value={q.explanation ?? ""} onChange={e => change(i, { explanation: e.target.value })} />
          </label>
          <div className={styles.formGrid}>
            <Input label="Question ID" value={q.id ?? ""} onChange={e => change(i, { id: e.target.value })} />
            <Input label="Related topic" value={q.topic ?? ""} onChange={e => change(i, { topic: e.target.value })} />
            <Input label="Learning objective" value={q.objective ?? ""} onChange={e => change(i, { objective: e.target.value })} />
            <label className={styles.field}>Difficulty
              <select className={styles.select} value={q.difficulty ?? ""} onChange={e => change(i, { difficulty: e.target.value as Question["difficulty"] })}>
                <option value="">Choose difficulty</option>{difficulties.map(d => <option key={d}>{d}</option>)}
              </select>
            </label>
            <label className={styles.field}>Assessment skill
              <select className={styles.select} value={q.skill ?? ""} onChange={e => change(i, { skill: e.target.value as Question["skill"] })}>
                <option value="">Choose skill</option>{skills.map(d => <option key={d}>{d}</option>)}
              </select>
            </label>
          </div>
          <button type="button" className={styles.button + " " + styles.buttonDanger}
            onClick={() => update(questions.filter((_, k) => k !== i))}>Delete question {i + 1}</button>
        </div>
      </details>;
    })}
    {!parsed.success && <p className={styles.noticeError} role="status">
      {parsed.error.issues[0].path.length > 0 && "Question " + (Number(parsed.error.issues[0].path[0]) + 1) + " · "}
      {parsed.error.issues[0].path.slice(1).join(" ")} {parsed.error.issues[0].message}
    </p>}
    <div className={styles.buttonRow}>
      <button type="button" className={button} disabled={questions.length >= 20 || preview}
        onClick={() => update([...questions, { id: crypto.randomUUID(), options: ["", "", "", ""] }])}>Add question</button>
      {questions.length === 20 && parsed.success && <label className={styles.checkRow}>
        <input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />
        I verified the syllabus, distractors, answer keys and explanations.
      </label>}
      <button type="button" className={primary} disabled={!parsed.success} onClick={() => {
        if (parsed.success) save({ action: "quiz", id: lesson.id, questions: parsed.data, reviewed });
      }}>{reviewed ? "Save reviewed quiz" : "Save draft quiz"}</button>
    </div>
  </div>;
}

export function AssignmentEditor({ lesson, save }: { lesson: Lesson; save: Save }) {
  const [rows, setRows] = useState<Criterion[]>(() => Array.isArray(lesson.rubric) ? lesson.rubric : []);
  const total = rows.reduce((sum, row) => sum + (Number(row.points) || 0), 0);
  return <form className={styles.form} onSubmit={event => {
    event.preventDefault();
    save({ action: "assignment", id: lesson.id, prompt: String(new FormData(event.currentTarget).get("prompt")), rubric: rows });
  }}>
    <Area label="Task, expected deliverables, submission instructions and example" name="prompt" value={lesson.prompt ?? lesson.instruction ?? ""} required />
    <strong>Evaluation rubric · {total} / 100 points</strong>
    {rows.map((row, i) => <div key={i} className={styles.formGrid}>
      <Input label={"Criterion " + (i + 1)} value={row.criterion} onChange={event =>
        setRows(rows.map((r, j) => i === j ? { ...r, criterion: event.target.value } : r))} />
      <div className={styles.buttonRow}>
        <Input label="Points" type="number" min={1} max={100} value={row.points || ""} onChange={event =>
          setRows(rows.map((r, j) => i === j ? { ...r, points: Number(event.target.value) } : r))} />
        <button className={button} type="button" onClick={() => setRows(rows.filter((_, j) => i !== j))}>Remove criterion</button>
      </div>
    </div>)}
    <div className={styles.buttonRow}>
      <button type="button" className={button} disabled={rows.length >= 30}
        onClick={() => setRows([...rows, { criterion: "", points: 0 }])}>Add criterion</button>
      <button type="submit" className={primary} disabled={total !== 100}>Save assignment and rubric</button>
    </div>
  </form>;
}
