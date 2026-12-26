type TypedItem = {
  itemType?: string;
  item_type?: string;
  orderIndex?: number;
  order_index?: number;
};

export function curriculumItemType(item: TypedItem) {
  return item.itemType ?? item.item_type ?? "";
}

/** Homework is optional, so a course is complete without it. */
export function countsForProgress(item: TypedItem) {
  return curriculumItemType(item) !== "assignment";
}

/** The lesson to go on with: an open required step first, then the homework after the lesson the learner opened last. */
export function nextStep<T extends TypedItem & { id: string }>(open: T[], activeId: string | null | undefined, isDone: (item: T) => boolean): T | undefined {
  const active = open.findIndex((item) => item.id === activeId);
  const left = open.filter((item) => !isDone(item));
  return left.find((item) => item.id === activeId && countsForProgress(item))
    ?? left.find(countsForProgress)
    ?? open.slice(Math.max(active, 0)).find((item) => !isDone(item))
    ?? left[0];
}

function isClassItem(item: TypedItem) {
  const type = curriculumItemType(item);
  return type === "class" || type === "conceptual_session";
}

function isAssignmentItem(item: TypedItem) {
  return curriculumItemType(item) === "assignment";
}

export function interleaveCurriculumItems<T extends TypedItem>(items: T[]): T[] {
  // Saved curriculum order also defines the server's project and quiz gates.
  // Only infer assignment positions for outlines that have no explicit order.
  if (items.every(item => typeof (item.orderIndex ?? item.order_index) === "number")) {
    return [...items].sort((a, b) => (a.orderIndex ?? a.order_index!) - (b.orderIndex ?? b.order_index!));
  }
  const assignments = items.filter(isAssignmentItem);
  if (!assignments.length) return items;

  const alreadyInterleaved = items.every((item, index) => {
    if (!isAssignmentItem(item)) return true;
    return index > 0 && isClassItem(items[index - 1]);
  });
  if (alreadyInterleaved) return items;

  const nonAssignments = items.filter((item) => !isAssignmentItem(item));
  const classCount = nonAssignments.filter(isClassItem).length;
  if (!classCount) return items;

  const result: T[] = [];
  let assignmentIndex = 0;
  let classOrdinal = 0;

  for (const item of nonAssignments) {
    result.push(item);
    if (!isClassItem(item)) continue;
    classOrdinal += 1;
    const targetAssignments = Math.ceil((classOrdinal * assignments.length) / classCount);
    while (assignmentIndex < targetAssignments) {
      result.push(assignments[assignmentIndex]);
      assignmentIndex += 1;
    }
  }
  while (assignmentIndex < assignments.length) {
    result.push(assignments[assignmentIndex]);
    assignmentIndex += 1;
  }
  return result;
}
