export type {
  WorkspaceItemType, LearningInsights, WorkspaceVideo, WorkspaceSubmission, WorkspaceQuizInfo,
  WorkspaceAssignmentInfo, WorkspaceItemProgress, WorkspaceItem, WorkspaceModule, WorkspaceMission,
  WorkspaceCourse, WorkspaceData,
} from "@/server/workspace";
export type { SelectedTrack } from "@/server/enrollment-service";
export type { HomeworkGateLock as WorkspaceHomeworkLock } from "@/server/drip-engine";
export type TrackKey = "shared" | "industry" | "thesis" | "bonus";
