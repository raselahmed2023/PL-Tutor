export interface WorkspaceItem {
  id: string;
  title: string;
  kind: "class" | "instruction" | "conceptual_session" | "assignment" | "quiz" | "project" | "capstone" | "mock_interview";
}
