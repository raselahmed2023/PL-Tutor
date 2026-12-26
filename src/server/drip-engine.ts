import { classDay, REST_DAYS, REST_DAYS_SINCE } from "@/lib/class-rhythm";

export const DAILY_UNLOCK_HOUR = 21;
export const HOUR_MS = 60 * 60 * 1000;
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

/** The classes that a running course had already opened, one each evening, when the rest days began. A newer course has none. */
export function dailyClasses(startedAt: Date, timeZone: string) {
  if (startedAt >= REST_DAYS_SINCE) return 0;
  const zone = safeTimeZone(timeZone);
  const [first, last] = [startedAt, REST_DAYS_SINCE].map((date) => Date.parse(dateKeyInZone(date, zone)));
  return (last - first) / (24 * HOUR_MS) + 1;
}

/**
 * The first class opens at enrollment, every later class at 9:00 PM local time
 * (6:00 / 7:00 PM when 20 Gems were spent on a 2 or 3 hour early unlock).
 * `ordinal` is the 1-based position of the class in the learner's sequence. After every fifth class come two rest days.
 */
export function computeUnlockAt(ordinal: number, startedAt: Date, timeZone: string, earlyHours: EarlyUnlockHours = 0) {
  if (ordinal <= 1) return new Date(startedAt);
  const zone = safeTimeZone(timeZone);
  const local = localDigits(startedAt, zone);
  const target = addCalendarDays(local, classDay(ordinal, dailyClasses(startedAt, zone)));
  return zonedTimeToUtc(target.year, target.month, target.day, localUnlockHour(earlyHours), zone);
}

export function dateKeyInZone(date: Date, timeZone: string) {
  const digits = localDigits(date, safeTimeZone(timeZone));
  return `${digits.year}-${String(digits.month).padStart(2, "0")}-${String(digits.day).padStart(2, "0")}`;
}

export function adjacentDayKey(date: Date, timeZone: string, shift: number) {
  const { year, month, day } = addCalendarDays(localDigits(date, safeTimeZone(timeZone)), shift);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Two days without a class never end a streak, because every course has two rest days. */
const STREAK_DAYS = REST_DAYS + 1;

/** The class after `last` opens at most three evenings later and stays on time for at least 24 hours. Then the streak is over. */
export function visibleStreak(streak: number, last: string | null, timeZone: string, now = new Date()) {
  const oldest = adjacentDayKey(new Date(now.getTime() - DAILY_UNLOCK_HOUR * HOUR_MS), timeZone, -STREAK_DAYS);
  return last !== null && last >= oldest ? streak : 0;
}

/** A class counts for the evening it opened, also when it is finished after midnight. Returns null when that evening already counts. */
export function advanceStreak(streak: number, last: string | null, scheduledAt: Date, timeZone: string, now = new Date()) {
  const evening = scheduledAt < now ? scheduledAt : now;
  const day = dateKeyInZone(evening, timeZone);
  if (last !== null && last >= day) return null;
  return { day, streak: last !== null && last >= adjacentDayKey(evening, timeZone, -STREAK_DAYS) ? streak + 1 : 1 };
}

export interface CourseStep {
  id: string;
  orderIndex: number;
  itemType: string;
  title: string;
  assignmentId?: string | null;
}

/** The required project that a learner has to hand in before the lessons behind it open. */
export interface ProjectLock {
  itemId: string;
  title: string;
  assignmentId: string | null;
  message: string;
}

/** Module projects and the capstone are required. Homework is optional. */
export function isRequiredWork(itemType: string) {
  return itemType === "project" || itemType === "capstone";
}

/** "Project 01: Build a CLI" is "Project 01" in a short message. */
export function shortTitle(title: string) {
  return title.replace(/\s*[:–—]\s.*$/, "").trim() || title;
}

/**
 * Everything behind a required project stays closed until the project is handed in. Homework never closes anything.
 * A learner who already worked on a later lesson (`workedOn`) passed the project before it was required, so it closes nothing.
 */
export function computeProjectLocks(
  modules: Array<{ id: string; orderIndex?: number }>,
  itemsByModule: Map<string, CourseStep[]>,
  handedInAssignmentIds: Set<string>,
  workedOn: Set<string> = new Set(),
) {
  const locks = { items: new Map<string, ProjectLock>(), modules: new Map<string, ProjectLock>() };
  const ordered = [...modules].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
    .map((mod) => ({ id: mod.id, items: [...(itemsByModule.get(mod.id) ?? [])].sort((a, b) => a.orderIndex - b.orderIndex) }));
  let ahead = ordered.flatMap((mod) => mod.items).findLastIndex((item) => workedOn.has(item.id));
  let lock: ProjectLock | null = null;
  for (const mod of ordered) {
    if (lock) locks.modules.set(mod.id, lock);
    for (const item of mod.items) {
      if (lock) locks.items.set(item.id, lock);
      else if (ahead-- <= 0 && isRequiredWork(item.itemType) && !(item.assignmentId && handedInAssignmentIds.has(item.assignmentId))) {
        lock = { itemId: item.id, title: item.title, assignmentId: item.assignmentId ?? null, message: `Hand in ${shortTitle(item.title)} first` };
      }
    }
  }
  return locks;
}
