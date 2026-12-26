/** Five classes open on five evenings in a row. Then come two rest days without a new class, for practice, homework and a break. */
export const CLASSES_PER_WEEK = 5;
export const REST_DAYS = 2;

/** Before this moment a class opened every evening. Courses that were already running keep all of those classes. */
export const REST_DAYS_SINCE = new Date("2026-12-27T00:00:00Z");

/**
 * Days between the start of a course and the evening on which its first, second, … class opens.
 * The first `daily` classes opened one evening after the other, before there were rest days.
 */
export function classDay(classNumber: number, daily = 0) {
  if (classNumber <= daily) return classNumber - 1;
  const position = classNumber - daily - 1;
  return daily + position + REST_DAYS * Math.floor(position / CLASSES_PER_WEEK);
}

/** The sixth, eleventh, … class opens after the rest days. */
export function opensAfterRest(classNumber: number, daily = 0) {
  const position = classNumber - daily - 1;
  return position > 0 && position % CLASSES_PER_WEEK === 0;
}
