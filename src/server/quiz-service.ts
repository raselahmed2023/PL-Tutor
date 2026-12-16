export interface BankQuestion {
  draft?: boolean;
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  difficulty?: string;
  topic?: string;
  objective?: string;
  skill?: string;
}

export type AttemptQuestion = BankQuestion;

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function isQuestion(value: unknown): value is BankQuestion {
  if (!value || typeof value !== "object") return false;
  const question = value as Record<string, unknown>;
  return typeof question.id === "string" && !!question.id
    && typeof question.prompt === "string" && !!question.prompt
    && Array.isArray(question.options) && question.options.length >= 2 && question.options.length <= 8
    && question.options.every((option): option is string => typeof option === "string" && !!option.trim())
    && typeof question.correctIndex === "number" && Number.isInteger(question.correctIndex)
    && question.correctIndex >= 0 && question.correctIndex < question.options.length;
}

export function parseQuestionBank(value: unknown): BankQuestion[] {
  return Array.isArray(value) ? value.filter(isQuestion) : [];
}

/** Reshuffles question order and option order while remapping the stored answer key. */
export function buildSnapshot(bank: BankQuestion[]): AttemptQuestion[] {
  return shuffle(bank).map((question) => {
    const order = shuffle(question.options.map((_, index) => index));
    return {
      ...question,
      options: order.map((index) => question.options[index]),
      correctIndex: order.indexOf(question.correctIndex),
    };
  });
}

export function readSnapshot(value: unknown): AttemptQuestion[] {
  return parseQuestionBank(value);
}

export function gradeSnapshot(snapshot: AttemptQuestion[], answers: Record<string, number>) {
  let correct = 0;
  for (const question of snapshot) {
    if (answers[question.id] === question.correctIndex) correct += 1;
  }
  const total = snapshot.length;
  return { correct, total, score: total ? Math.round((correct / total) * 100) : 0 };
}

export function publicQuestions(snapshot: AttemptQuestion[]) {
  return snapshot.map((question) => ({ id: question.id, prompt: question.prompt, options: question.options }));
}

export const QUIZ_DURATION_MS = 20 * 60 * 1000;
export const QUIZ_COOLDOWN_MS = 10 * 60 * 1000;

export function validCheckpoint(bank: BankQuestion[]) {
  return bank.length === 20
    && bank.every(question => question.draft !== true && !!question.id.trim() && !!question.prompt.trim())
    && new Set(bank.map(question => question.id)).size === 20
    && new Set(bank.map(question => question.prompt.trim().toLowerCase())).size === 20
    && bank.every(question => new Set(question.options.map(option => option.trim().toLowerCase())).size === question.options.length);
}

export function quizExpiry(start: Date, nowMs = Date.now()) {
  const deadline = start.getTime() + QUIZ_DURATION_MS;
  return { deadline, expired: nowMs >= deadline, cooldownUntil: new Date(deadline + QUIZ_COOLDOWN_MS) };
}
