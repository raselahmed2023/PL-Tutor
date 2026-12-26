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
  return zonedTimeToUtc(target.year, target.month, target.day, localUnlockHour(earlyHours), zone);
}

export function dateKeyInZone(date: Date, timeZone: string) {
  const digits = localDigits(date, safeTimeZone(timeZone));
  return `${digits.year}-${String(digits.month).padStart(2, "0")}-${String(digits.day).padStart(2, "0")}`;
}

export function adjacentDayKey(date: Date, timeZone: string, shift: -1 | 1) {
  const { year, month, day } = addCalendarDays(localDigits(date, safeTimeZone(timeZone)), shift);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** The class after `last` opens the next evening and stays on time for 24 hours, so a streak lasts until 9 PM two days later. */
export function visibleStreak(streak: number, last: string | null, timeZone: string, now = new Date()) {
  const oldest = adjacentDayKey(new Date(now.getTime() - DAILY_UNLOCK_HOUR * HOUR_MS), timeZone, -1);
  return last !== null && last >= oldest ? streak : 0;
}

/** A class counts for the evening it opened, also when it is finished after midnight. Returns null when that evening already counts. */
export function advanceStreak(streak: number, last: string | null, scheduledAt: Date, timeZone: string, now = new Date()) {
  const evening = scheduledAt < now ? scheduledAt : now;
  const day = dateKeyInZone(evening, timeZone);
  if (last !== null && last >= day) return null;
  return { day, streak: last === adjacentDayKey(evening, timeZone, -1) ? streak + 1 : 1 };
}

export interface SequentialHomeworkItem {
  id: string;
  moduleId: string;
  orderIndex: number;
  itemType: string;
  title: string;
  assignmentId?: string | null;
}

export interface HomeworkGateLock {
  homeworkItemId: string;
  homeworkTitle: string;
  homeworkLabel: string;
  assignmentId: string | null;
  message: string;
}

export interface SequentialHomeworkGate {
  homeworkItemIds: Set<string>;
  submittedHomeworkItemIds: Set<string>;
  lockedItemIds: Set<string>;
  lockedModuleIds: Set<string>;
  lockByItemId: Map<string, HomeworkGateLock>;
  lockByModuleId: Map<string, HomeworkGateLock>;
}

export function homeworkLabelFromTitle(title: string) {
  const match = title.match(/Homework\s+\d+/i);
  if (match) return match[0];
  const fallback = title.replace(/\s*[:.\-–—].*$/, "").trim();
  return fallback || title;
}

export function homeworkGateMessage(title: string) {
  return `Approval required for ${homeworkLabelFromTitle(title)}`;
}

export function isSequentialHomeworkPair(
  previous: { itemType: string } | undefined,
  current: { itemType: string },
) {
  return (previous?.itemType === "class" || previous?.itemType === "conceptual_session") && current.itemType === "assignment";
}

export function computeSequentialHomeworkGate(
  modules: Array<{ id: string; orderIndex?: number }>,
  itemsByModule: Map<string, SequentialHomeworkItem[]>,
  submittedAssignmentIds: Set<string>,
): SequentialHomeworkGate {
  const result: SequentialHomeworkGate = {
    homeworkItemIds: new Set<string>(),
    submittedHomeworkItemIds: new Set<string>(),
    lockedItemIds: new Set<string>(),
    lockedModuleIds: new Set<string>(),
    lockByItemId: new Map<string, HomeworkGateLock>(),
    lockByModuleId: new Map<string, HomeworkGateLock>(),
  };

  const orderedModules = [...modules].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  let activeLock: HomeworkGateLock | null = null;

  for (const mod of orderedModules) {
    const moduleLock = activeLock;
    if (moduleLock) {
      result.lockedModuleIds.add(mod.id);
      result.lockByModuleId.set(mod.id, moduleLock);
    }

    const items = [...(itemsByModule.get(mod.id) ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      const previous = items[index - 1];

      if (activeLock) {
        result.lockedItemIds.add(item.id);
        result.lockByItemId.set(item.id, activeLock);
      }

      if (isSequentialHomeworkPair(previous, item)) {
        result.homeworkItemIds.add(item.id);
        const submitted = (item.assignmentId !== undefined && item.assignmentId !== null
          && submittedAssignmentIds.has(item.assignmentId))
          || submittedAssignmentIds.has(item.id);
        if (submitted) {
          result.submittedHomeworkItemIds.add(item.id);
        } else if (!activeLock) {
          const lock: HomeworkGateLock = {
            homeworkItemId: item.id,
            homeworkTitle: item.title,
            homeworkLabel: homeworkLabelFromTitle(item.title),
            assignmentId: item.assignmentId ?? null,
            message: homeworkGateMessage(item.title),
          };
          activeLock = lock;
        }
      }
    }
  }

  return result;
}
