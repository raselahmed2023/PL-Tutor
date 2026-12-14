export const DAILY_UNLOCK_HOUR = 21;
export type EarlyUnlockHours = 0 | 2 | 3;

export function localUnlockHour(early: EarlyUnlockHours = 0) {
  return DAILY_UNLOCK_HOUR - early;
}

interface LocalDigits {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function zoneFormatter(timeZone: string) {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export function isValidTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function safeTimeZone(timeZone: string | null | undefined) {
  return timeZone && isValidTimeZone(timeZone) ? timeZone : "UTC";
}

function localDigits(date: Date, timeZone: string): LocalDigits {
  const parts: Record<string, string> = {};
  for (const part of zoneFormatter(timeZone).formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

function offsetMillis(date: Date, timeZone: string) {
  const digits = localDigits(date, timeZone);
  const asUtc = Date.UTC(digits.year, digits.month - 1, digits.day, digits.hour, digits.minute, digits.second);
  return asUtc - date.getTime();
}

// Converts a wall-clock time in an IANA zone to a UTC instant (handles DST offsets).
export function zonedTimeToUtc(year: number, month: number, day: number, hour: number, timeZone: string) {
  const naive = Date.UTC(year, month - 1, day, hour, 0, 0, 0);
  let instant = naive;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    instant = naive - offsetMillis(new Date(instant), timeZone);
  }
  return new Date(instant);
}

function addCalendarDays({ year, month, day }: Pick<LocalDigits, "year" | "month" | "day">, days: number) {
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
}

/**
 * Day 1 Instant · Day 2+ 9:00 PM local drip.
 * `ordinal` is the 1-based position of the class in the learner's pacing sequence.
 * The first class unlocks at enrollment; every later class unlocks at 9:00 PM local
 * (6:00 / 7:00 PM when 20 Gems were spent on a 2 or 3 hour early unlock).
 */
export function computeUnlockAt(ordinal: number, startedAt: Date, timeZone: string, earlyHours: EarlyUnlockHours = 0) {
  if (ordinal <= 1) return new Date(startedAt);
  const zone = safeTimeZone(timeZone);
  const local = localDigits(startedAt, zone);
  const target = addCalendarDays(local, ordinal - 1);
  const unlock = zonedTimeToUtc(target.year, target.month, target.day, localUnlockHour(earlyHours), zone);
  if (earlyHours > 0) return new Date(unlock.getTime() - earlyHours * 60 * 60 * 1000);
  return unlock;
}

export function dateKeyInZone(date: Date, timeZone: string) {
  const digits = localDigits(date, safeTimeZone(timeZone));
  return `${digits.year}-${String(digits.month).padStart(2, "0")}-${String(digits.day).padStart(2, "0")}`;
}
