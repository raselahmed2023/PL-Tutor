export function qualifiesForHandsOnBadge(assignmentStatuses: readonly string[]) {
  return assignmentStatuses.length > 0 && assignmentStatuses.every(status => status === "approved");
}
