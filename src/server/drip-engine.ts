export const DAILY_UNLOCK_HOUR = 21;
export type EarlyUnlockHours = 0 | 2 | 3;

export function localUnlockHour(early: EarlyUnlockHours = 0) {
  return DAILY_UNLOCK_HOUR - early;
}
