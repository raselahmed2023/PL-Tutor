const ARABIC_WITH_BLANKS = /(?:___|[\u0600-\u06FF])(?:\s*(?:___|[\u0600-\u06FF]))+/g;

/**
 * A blank at the edge of an Arabic sentence belongs to that sentence. The two invisible signs keep it there:
 * without them, a left-to-right page shows the blank on the wrong side.
 */
export function keepBlanksInArabic(text: string) {
  return text.replace(ARABIC_WITH_BLANKS, run =>
    run.includes("___") && /[\u0621-\u064A]/.test(run) ? "\u2067" + run + "\u2069" : run);
}
