export type ItemType =
  | "class"
  | "instruction"
  | "conceptual_session"
  | "assignment"
  | "quiz"
  | "project"
  | "capstone"
  | "mock_interview";

export function defaultMinutes(itemType: ItemType) {
  switch (itemType) {
    case "class": return 120;
    case "conceptual_session": return 60;
    case "assignment": return 30;
    case "quiz": return 20;
    case "project": return 90;
    case "capstone": return 120;
    case "mock_interview": return 30;
    default: return 10;
  }
}
