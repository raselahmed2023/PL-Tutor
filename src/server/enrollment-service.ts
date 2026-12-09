export const MAX_ACTIVE_COURSES = 3;

export function hasEnrollmentSlot(activeCount: number) {
  return activeCount < MAX_ACTIVE_COURSES;
}
