/** The most videos one class can hold. Outlines have up to eight points, so each point can have its own part. */
export const MAX_CLASS_PARTS = 8;

/** Videos in "Class 07: …" are numbered 7.1, 7.2 and so on. Lessons without a number of their own use "Part 1". */
export function partLabel(lessonTitle: string, part: number) {
  const lesson = /^(?:class|day|week)\s*0*(\d+)\b/i.exec(lessonTitle.trim())?.[1];
  return lesson ? `${lesson}.${part}` : `Part ${part}`;
}

/** The outline points a reviewer assigned to a video, as positions in the lesson's topic bullets. */
export function coveredPoints(metadata: Record<string, unknown> | null | undefined): number[] {
  const covers = metadata?.covers;
  return Array.isArray(covers) ? [...new Set(covers.filter((n): n is number => Number.isSafeInteger(n) && n >= 0))].sort((a, b) => a - b) : [];
}
