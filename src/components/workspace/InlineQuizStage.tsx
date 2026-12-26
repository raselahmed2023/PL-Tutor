"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { keepBlanksInArabic } from "@/lib/arabic-text";
import { textLang } from "@/lib/text-lang";
import styles from "./workspace.module.css";

export interface QuizStageQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export interface QuizSubmitResult {
  review?: { prompt: string; explanation: string | null; correct_answer: string; correct: boolean }[];
  score_percent: number;
  correct: number;
  total: number;
  passed: boolean;
  pass_threshold: number;
  cooldown_until?: string | null;
  awarded_gems?: number;
  certificate_tracking_no?: string | null;
}

export interface InlineQuizStageProps {
  onActive?: (itemId: string) => void;
  itemId?: string;
  passed?: boolean;
  quizId?: string;
  quizTitle?: string;
  passThreshold?: number;
  attemptId?: string;
  attempt_id?: string;
  startedAt?: string;
  started_at?: string;
  questions?: QuizStageQuestion[];
  onSubmitted?: (result: QuizSubmitResult) => void;
}

const QUIZ_DURATION_SECONDS = 20 * 60;

function formatTime(totalSeconds: number) {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function InlineQuizStage({
  quizId,
  onActive,
  itemId,
  passed,
  quizTitle = "Module Quiz",
  passThreshold = 90,
  attemptId,
  attempt_id,
  startedAt,
  started_at,
  questions: initialQuestions,
  onSubmitted,
}: InlineQuizStageProps) {
  const initialAttemptId = attemptId ?? attempt_id ?? null;
  const initialStartedAt = startedAt ?? started_at ?? null;
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(
    initialAttemptId && initialStartedAt ? initialAttemptId : null,
  );
  const [activeStartedAt, setActiveStartedAt] = useState<string | null>(
    initialAttemptId && initialStartedAt ? initialStartedAt : null,
  );
  const [questions, setQuestions] = useState<QuizStageQuestion[]>(initialQuestions ?? []);
  const [threshold, setThreshold] = useState(passThreshold);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [remaining, setRemaining] = useState(() =>
    initialStartedAt
      ? Math.max(0, QUIZ_DURATION_SECONDS - Math.floor((Date.now() - new Date(initialStartedAt).getTime()) / 1000))
      : QUIZ_DURATION_SECONDS,
  );
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuizSubmitResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [terminated, setTerminated] = useState(false);
  const [checked, setChecked] = useState(false);
  const outcome = useRef<HTMLHeadingElement>(null);
  const answersRef = useRef(answers);
  const submittedRef = useRef(false);
  const serverOffset = useRef(0);
  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { if (result) outcome.current?.focus(); }, [result]);

  const active = Boolean(activeAttemptId && activeStartedAt && !result && !terminated);
  useEffect(() => {
    onActive?.((active || starting) && itemId ? itemId : "");
    return () => onActive?.("");
  }, [active, starting, onActive, itemId]);

  const submitQuiz = useCallback(async (auto = false) => {
    if (!activeAttemptId || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/quizzes/attempts/${activeAttemptId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: answersRef.current, auto_submit: auto }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const code = payload?.error?.code;
        setError(
          code === "QUIZ_TIME_EXPIRED"
            ? "The 20-minute quiz timer expired and the attempt was closed."
            : payload?.error?.message ?? "Your quiz could not be submitted. Please try again.",
        );
        if (auto || code === "QUIZ_TIME_EXPIRED" || code === "ATTEMPT_CLOSED") setTerminated(true);
        submittedRef.current = false;
        return;
      }
      const submitted = payload as QuizSubmitResult;
      setResult(submitted);
      onSubmitted?.(submitted);
    } catch {
      if (auto) setTerminated(true);
      setError("Your quiz could not be submitted. Check your connection and try again.");
      submittedRef.current = false;
    } finally {
      setSubmitting(false);
    }
  }, [activeAttemptId, onSubmitted]);

  const terminateAttempt = useCallback(async () => {
    if (!activeAttemptId || submittedRef.current || result || terminated) return;
    submittedRef.current = true;
    setTerminated(true);
    setError("Quiz terminated after a tab switch. Your 10-minute cooldown starts now.");
    try {
      await fetch(`/api/quizzes/attempts/${activeAttemptId}/terminate`, {
        method: "POST",
        keepalive: true,
      });
    } catch {
      // Termination is enforced server-side when possible.
    }
  }, [activeAttemptId, result, terminated]);

  useEffect(() => {
    if (!active || !activeStartedAt) return;
    const deadline = new Date(activeStartedAt).getTime() + QUIZ_DURATION_SECONDS * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now() - serverOffset.current) / 1000));
      setRemaining(left);
      // Send in the final second so the answer body reaches the server before its hard deadline.
      if (left <= 1) void submitQuiz(true);
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [active, activeStartedAt, submitQuiz]);

  useEffect(() => {
    if (!active) return;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void terminateAttempt();
    };
    const onBlur = () => void terminateAttempt();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    };
  }, [active, terminateAttempt]);

  async function startQuiz() {
    if (!quizId || starting) return;
    setStarting(true);
    setTerminated(false);
    setResult(null);
    setActiveAttemptId(null);
    setError(null);
    try {
      const sentAt = Date.now();
      const response = await fetch(`/api/quizzes/${quizId}/start`, {
        method: "POST",
      });
      const receivedAt = Date.now();
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setError(payload?.cooldown_until ? "Retry after " + new Date(payload.cooldown_until).toLocaleTimeString() : payload?.error?.message ?? "The quiz could not be started.");
        return;
      }
      const started = payload.started_at ?? new Date().toISOString();
      const duration = typeof payload.duration_seconds === "number"
        ? payload.duration_seconds
        : QUIZ_DURATION_SECONDS;
      const serverTime = Date.parse(payload.server_time);
      serverOffset.current = Number.isFinite(serverTime) ? serverTime - (sentAt + receivedAt) / 2 : 0;
      setActiveAttemptId(payload.attempt_id);
      setActiveStartedAt(started);
      setQuestions(payload.questions ?? []);
      setThreshold(payload.pass_threshold ?? passThreshold);
      setRemaining(Math.max(0, Math.ceil((Date.parse(started) + duration * 1000 - receivedAt - serverOffset.current) / 1000)));
      setAnswers({});
      setChecked(false);
      submittedRef.current = false;
    } catch {
      setError("The quiz could not be started. Please try again.");
    } finally {
      setStarting(false);
    }
  }

  const unanswered = questions.flatMap((question, index) => answers[question.id] === undefined ? [index + 1] : []);

  const timerTone = useMemo(() => {
    if (remaining < 120) return "bg-red-500/20 text-red-300 border-red-500 animate-pulse";
    if (remaining < 300) return "bg-amber-500/20 text-amber-300 border-amber-500";
    return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
  }, [remaining]);

  return (
    <section className={styles.stage} data-quiz-stage="true">
      <header className={styles.stageHeader}>
        <span className={styles.kicker}>Anti-cheat Module Quiz · {threshold}% pass gate</span>
        <h2>{quizTitle}</h2>
        <span
          className={`inline-flex min-w-20 items-center justify-center rounded-lg border px-3 py-1 font-mono text-lg font-bold tabular-nums ${timerTone}`}
          role="timer"
          aria-label={`Time remaining ${formatTime(remaining)}`}
        >
          {formatTime(remaining)}
        </span>
      </header>

      {passed && !result && <p className={styles.section}>Checkpoint passed.</p>}
      {!passed && (!activeAttemptId || terminated || (result && !result.passed)) && (
        <div className={styles.section}>
          <p>
            20 multiple-choice questions · 20-minute time limit · {threshold}% pass gate.
            Leaving the tab terminates the attempt with a 10-minute cooldown.
          </p>
          <button type="button" className={`${styles.button} ${styles.nextButton}`} onClick={() => void startQuiz()} disabled={starting || !quizId}>
            {starting ? "Starting…" : "Start Quiz"}
          </button>
        </div>
      )}

      {activeAttemptId && !result && !terminated && (
        <div className={styles.section}>
          {questions.map((question, index) => (
            <fieldset key={question.id} className="mb-4 rounded-xl border border-white/10 bg-[#0b0e0d] p-4">
              <legend lang={textLang(question.prompt)} className="float-left mb-2 w-full text-sm font-semibold text-zinc-100">
                {index + 1}. {keepBlanksInArabic(question.prompt)}
              </legend>
              <div className="clear-both grid gap-2">
                {question.options.map((option, optionIndex) => {
                  const selected = answers[question.id] === optionIndex;
                  return (
                    <label
                      key={optionIndex}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                        selected ? "border-emerald-500 bg-emerald-500/10 text-emerald-200" : "border-white/10 text-zinc-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name={question.id}
                        checked={selected}
                        onChange={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))}
                        disabled={submitting}
                      />
                      <span lang={textLang(option)}>{option}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          {checked && unanswered.length > 0 && (
            <p className={`${styles.lockNotice} mb-3`} role="alert">
              {unanswered.length === 1 ? "One question has" : `${unanswered.length} questions have`} no answer yet: {unanswered.join(", ")}.
            </p>
          )}
          <button
            type="button"
            className={`${styles.button} ${styles.nextButton}`}
            onClick={() => {
              if (unanswered.length && !checked) setChecked(true);
              else void submitQuiz(false);
            }}
            disabled={submitting}
          >
            {submitting ? "Submitting…" : checked && unanswered.length ? "Submit anyway" : "Submit Quiz"}
          </button>
        </div>
      )}

      {result && (
        <div className={styles.section}>
          <h3 ref={outcome} tabIndex={-1}>{result.passed ? "Quiz Passed" : "Quiz Not Passed"}</h3>
          <p>
            Score: <strong>{result.score_percent}%</strong> ({result.correct}/{result.total}) · Pass gate: {result.pass_threshold}%.
          </p>
          {result.passed && result.review?.length ? <details className="mt-3">
            <summary>Review answers and explanations</summary>
            {result.review.map((entry, index) => <article className="my-3" key={index}>
              <h3 lang={textLang(entry.prompt)}>{index + 1}. {keepBlanksInArabic(entry.prompt)}</h3>
              <p>{entry.correct ? "Correct" : "Review"} · <span lang={textLang(entry.correct_answer)}>{entry.correct_answer}</span></p>
              {entry.explanation && <p lang={textLang(entry.explanation)}>{entry.explanation}</p>}
            </article>)}
          </details> : null}
          {result.awarded_gems ? <p>+{result.awarded_gems} Gems awarded.</p> : null}
          {result.cooldown_until ? (
            <p className={styles.lockNotice}>Cooldown active until {new Date(result.cooldown_until).toLocaleTimeString()}.</p>
          ) : null}
        </div>
      )}

      {error && <p className={styles.lockNotice} role="alert">{error}</p>}
    </section>
  );
}

export default InlineQuizStage;
